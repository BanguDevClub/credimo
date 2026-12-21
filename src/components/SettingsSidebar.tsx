import {
  BookOpen,
  Check,
  ChevronDown,
  Copy,
  Download,
  FolderOpen,
  Home,
  Layers,
  Pencil,
  Percent,
  RotateCcw,
  Save,
  Trash2,
  TrendingUp,
  Upload,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import credimoData from "../data/credimo-data.json";
import { getPresetColor } from "../engine/financing";
import {
  downloadJson,
  formatBRL,
  formatCompactBRL,
  formatMonthsAsYears,
  formatPercent,
} from "../engine/format";
import { getMipMonthlyPercentForAge } from "../engine/rates";
import {
  buildScenarioFilename,
  mergeConfigWithDefaults,
  parseImportedScenarios,
  serializeScenariosExport,
} from "../engine/scenarios";
import type {
  ModalityOverride,
  ModalityPreset,
  PresetGroup,
  SavedScenario,
  SimulationConfig,
} from "../types/simulation";
import { Checkbox } from "./ui/Checkbox";
import { CustomSelect, type SelectOption } from "./ui/CustomSelect";
import { NumberInput } from "./ui/NumberInput";
import { RangeSlider } from "./ui/RangeSlider";
import { SegmentedControl } from "./ui/SegmentedControl";
import { Switch } from "./ui/Switch";

export type SidebarTab = "property" | "modalities" | "rates" | "selic" | "sources";

interface SettingsSidebarProps {
  config: SimulationConfig;
  referenceInitialDeposit: number;
  selicDepletionMonth: number | null;
  savedScenarios: readonly SavedScenario[];
  activeScenarioId: string | null;
  onSaveScenario: (name: string) => void;
  onLoadScenario: (scenario: SavedScenario) => void;
  onUpdateScenario: (id: string) => void;
  onCloneScenario: (scenario: SavedScenario) => void;
  onRenameScenario: (id: string, nextName: string) => void;
  onDeleteScenario: (id: string) => void;
  onImportScenarios: (scenarios: SavedScenario[]) => void;
  activeTab: SidebarTab;
  onChangeTab: (tab: SidebarTab) => void;
  onChangeConfig: (next: SimulationConfig) => void;
  onResetDefaults: () => void;
  onResetPreset: (presetId: string) => void;
  onApplyRegionAndCotista: (region: SimulationConfig["region"], isCotistaFgts: boolean) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

const PRESETS = credimoData.presets as ModalityPreset[];
const GROUP_META: { key: PresetGroup; label: string }[] = [
  { key: "mcmv", label: "MCMV — Minha Casa, Minha Vida" },
  { key: "fgts", label: "Pró-Cotista FGTS" },
  { key: "bank", label: "Financiamento Bancário (SBPE / SFI)" },
  { key: "consortium", label: "Consórcio Imobiliário" },
];

const TABS: { id: SidebarTab; label: string; icon: typeof Home }[] = [
  { id: "property", label: "Imóvel", icon: Home },
  { id: "modalities", label: "Linhas", icon: Layers },
  { id: "rates", label: "Taxas", icon: Percent },
  { id: "selic", label: "SELIC", icon: TrendingUp },
  { id: "sources", label: "Dados", icon: BookOpen },
];

export function SettingsSidebar({
  config,
  referenceInitialDeposit,
  selicDepletionMonth,
  savedScenarios,
  activeScenarioId,
  onSaveScenario,
  onLoadScenario,
  onUpdateScenario,
  onCloneScenario,
  onRenameScenario,
  onDeleteScenario,
  onImportScenarios,
  activeTab,
  onChangeTab,
  onChangeConfig,
  onResetDefaults,
  onResetPreset,
  onApplyRegionAndCotista,
  isOpenMobile,
  onCloseMobile,
}: SettingsSidebarProps) {
  const [expandedPresetId, setExpandedPresetId] = useState<string | null>("mcmv-faixa-3");
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const [scenarioFeedback, setScenarioFeedback] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);
  const [newScenarioName, setNewScenarioName] = useState("");
  const [editingScenarioId, setEditingScenarioId] = useState<string | null>(null);
  const [editingScenarioName, setEditingScenarioName] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scenariosFileInputRef = useRef<HTMLInputElement>(null);

  const downPaymentValue = config.propertyValue * (config.downPaymentPercent / 100);
  const currentMipRate = getMipMonthlyPercentForAge(
    config.borrowerAge,
    credimoData.mipAgeBrackets,
    config.customMipMonthlyPercent,
  );

  const updateOverride = (presetId: string, patch: Partial<ModalityOverride>) => {
    const existing = config.overrides[presetId];
    if (!existing) return;
    onChangeConfig({
      ...config,
      overrides: {
        ...config.overrides,
        [presetId]: { ...existing, ...patch },
      },
    });
  };

  const refModalityOptions: SelectOption[] = PRESETS.map((p) => ({
    value: p.id,
    label: p.name,
    description: p.institution,
    dotColor: getPresetColor(p.colorToken),
  }));

  const handleExportConfig = () => {
    downloadJson("credimo-simulacao.json", JSON.stringify(config, null, 2));
  };

  const handleExportAllScenarios = () => {
    if (savedScenarios.length === 0) return;
    downloadJson(buildScenarioFilename(), serializeScenariosExport(savedScenarios));
    setScenarioFeedback({
      tone: "success",
      text:
        savedScenarios.length === 1
          ? "1 cenário exportado em JSON."
          : `${savedScenarios.length} cenários exportados em JSON.`,
    });
  };

  const handleExportSingleScenario = (scenario: SavedScenario) => {
    downloadJson(buildScenarioFilename(scenario.name), serializeScenariosExport([scenario]));
    setScenarioFeedback({
      tone: "success",
      text: `Cenário "${scenario.name}" exportado.`,
    });
  };

  const handleImportScenariosFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedScenarios(text);
      if (!parsed.ok) {
        setScenarioFeedback({ tone: "error", text: parsed.error });
        return;
      }
      onImportScenarios(parsed.scenarios);
      setScenarioFeedback({
        tone: "success",
        text:
          parsed.scenarios.length === 1
            ? "1 cenário importado com sucesso."
            : `${parsed.scenarios.length} cenários importados com sucesso.`,
      });
    } catch {
      setScenarioFeedback({
        tone: "error",
        text: "Não foi possível ler o arquivo selecionado.",
      });
    }
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<SimulationConfig>;
      if (typeof parsed.propertyValue !== "number" || !parsed.overrides) {
        setImportMessage("Arquivo inválido: formato não compatível com Credimo.");
        return;
      }
      onChangeConfig(mergeConfigWithDefaults(parsed));
      setImportMessage("Configuração importada com sucesso.");
    } catch {
      setImportMessage("Não foi possível ler o JSON selecionado.");
    }
  };

  return (
    <>
      <div
        className={`sidebar-backdrop ${isOpenMobile ? "is-open" : ""}`}
        aria-hidden="true"
        onClick={onCloseMobile}
      />
      <aside
        className={`sidebar ${isOpenMobile ? "is-open" : ""}`}
        aria-label="Configurações da simulação"
      >
        <div className="sidebar-mobile-close">
          <span>Configurações</span>
          <button
            type="button"
            className="btn btn-ghost btn-icon btn-sm"
            aria-label="Fechar painel de configurações"
            onClick={onCloseMobile}
          >
            <X size={16} />
          </button>
        </div>

        <div className="sidebar-tabs" role="tablist" aria-label="Categorias de configuração">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className="sidebar-tab"
                onClick={() => onChangeTab(tab.id)}
              >
                <Icon size={16} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="sidebar-content">
          {activeTab === "property" ? (
            <>
              <div className="sidebar-section">
                <h3 className="sidebar-section-title">Dados do Imóvel</h3>
                <NumberInput
                  label="Valor do imóvel"
                  prefix="R$"
                  value={config.propertyValue}
                  min={50000}
                  max={10000000}
                  step={10000}
                  decimals={0}
                  onChange={(val) => onChangeConfig({ ...config, propertyValue: val })}
                />
                <RangeSlider
                  value={config.propertyValue}
                  min={100000}
                  max={2500000}
                  step={10000}
                  ariaLabel="Controle deslizante do valor do imóvel"
                  onChange={(val) => onChangeConfig({ ...config, propertyValue: val })}
                />

                <RangeSlider
                  label="Entrada"
                  value={config.downPaymentPercent}
                  min={0}
                  max={85}
                  step={1}
                  displayValue={`${config.downPaymentPercent}% · ${formatBRL(downPaymentValue)}`}
                  onChange={(val) => onChangeConfig({ ...config, downPaymentPercent: val })}
                />

                <RangeSlider
                  label="Prazo do financiamento"
                  value={config.termMonths}
                  min={12}
                  max={420}
                  step={12}
                  displayValue={`${config.termMonths}m (${formatMonthsAsYears(config.termMonths)})`}
                  onChange={(val) => onChangeConfig({ ...config, termMonths: val })}
                />

                <div className="grid-2">
                  <NumberInput
                    label="Renda familiar"
                    prefix="R$"
                    compact
                    value={config.familyIncome}
                    min={1000}
                    max={500000}
                    step={500}
                    decimals={0}
                    onChange={(val) => onChangeConfig({ ...config, familyIncome: val })}
                  />
                  <NumberInput
                    label="Idade atual"
                    suffix="anos"
                    compact
                    value={config.borrowerAge}
                    min={18}
                    max={75}
                    step={1}
                    decimals={0}
                    badge={`MIP ${formatPercent(currentMipRate, 4)}`}
                    onChange={(val) => onChangeConfig({ ...config, borrowerAge: val })}
                  />
                </div>
              </div>

              <hr className="divider" />

              <div className="sidebar-section">
                <h3 className="sidebar-section-title">Enquadramento &amp; Amortização</h3>

                <div className="field">
                  <span className="field-label">Região (impacta MCMV)</span>
                  <SegmentedControl
                    ariaLabel="Região do imóvel"
                    fullWidth
                    size="sm"
                    value={config.region}
                    onChange={(region) => onApplyRegionAndCotista(region, config.isCotistaFgts)}
                    options={[
                      { value: "sul_sudeste_co", label: "S / SE / CO" },
                      { value: "norte_nordeste", label: "N / NE" },
                    ]}
                  />
                </div>

                <Switch
                  label="Cotista do FGTS (3+ anos)"
                  description="Reduz juros do MCMV e libera Pró-Cotista"
                  checked={config.isCotistaFgts}
                  onChange={(checked) => onApplyRegionAndCotista(config.region, checked)}
                />

                <div className="field">
                  <span className="field-label">Sistema de amortização</span>
                  <SegmentedControl
                    ariaLabel="Sistema de amortização"
                    fullWidth
                    size="sm"
                    value={config.amortizationSystem}
                    onChange={(amortizationSystem) =>
                      onChangeConfig({ ...config, amortizationSystem })
                    }
                    options={[
                      { value: "SAC", label: "SAC (Decrescente)" },
                      { value: "PRICE", label: "Price (Fixa)" },
                    ]}
                  />
                </div>

                <div className="field">
                  <span className="field-label">Convenção de taxa anual</span>
                  <SegmentedControl
                    ariaLabel="Convenção de taxa anual"
                    fullWidth
                    size="sm"
                    value={config.rateConvention}
                    onChange={(rateConvention) => onChangeConfig({ ...config, rateConvention })}
                    options={[
                      { value: "nominal", label: "Nominal (÷ 12)" },
                      { value: "effective", label: "Efetiva (composta)" },
                    ]}
                  />
                  <span className="field-hint">
                    Contratos Caixa/MCMV costumam divulgar taxa nominal anual ÷ 12.
                  </span>
                </div>
              </div>

              <hr className="divider" />

              <div className="sidebar-section">
                <h3 className="sidebar-section-title">Amortização Extra &amp; FGTS</h3>
                <NumberInput
                  label="Aporte extra mensal (recursos próprios)"
                  prefix="R$"
                  compact
                  value={config.extraAmortizationMonthly}
                  min={0}
                  max={100000}
                  step={100}
                  decimals={0}
                  hint="Abate direto do saldo devedor todo mês com capital próprio."
                  onChange={(val) => onChangeConfig({ ...config, extraAmortizationMonthly: val })}
                />

                <Switch
                  label="Usar FGTS na amortização"
                  description="Calcula o máximo disponível pela renda bruta (8% CLT/mês)"
                  checked={config.fgts.enabled}
                  onChange={(checked) =>
                    onChangeConfig({
                      ...config,
                      fgts: { ...config.fgts, enabled: checked },
                    })
                  }
                />

                {config.fgts.enabled ? (
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "0.65rem",
                      paddingLeft: "0.75rem",
                      borderLeft: "2px solid #D97706",
                    }}
                  >
                    <div className="equation-box" style={{ padding: "0.5rem 0.65rem" }}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: "0.73rem",
                          padding: "0.14rem 0",
                        }}
                      >
                        <span style={{ color: "var(--text-secondary)" }}>
                          Depósito FGTS ({formatPercent(config.fgts.depositPercentOfIncome, 0)}{" "}
                          renda)
                        </span>
                        <strong className="tabular" style={{ color: "#B45309" }}>
                          {formatBRL(
                            config.familyIncome * (config.fgts.depositPercentOfIncome / 100),
                          )}
                          /mês
                        </strong>
                      </div>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: "0.73rem",
                          padding: "0.14rem 0",
                        }}
                      >
                        <span style={{ color: "var(--text-secondary)" }}>
                          Máx. ciclo {config.fgts.intervalMonths}m (c/ renda)
                        </span>
                        <strong className="tabular">
                          {formatBRL(
                            config.familyIncome *
                              (config.fgts.depositPercentOfIncome / 100) *
                              config.fgts.intervalMonths +
                              config.fgts.initialBalance,
                          )}
                        </strong>
                      </div>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: "0.73rem",
                          padding: "0.14rem 0",
                        }}
                      >
                        <span style={{ color: "var(--text-secondary)" }}>Teto uso na parcela</span>
                        <strong className="tabular">
                          Até {config.fgts.maxInstallmentReductionPercent}%
                        </strong>
                      </div>
                    </div>

                    <NumberInput
                      label="Saldo inicial do FGTS"
                      prefix="R$"
                      compact
                      value={config.fgts.initialBalance}
                      min={0}
                      max={2000000}
                      step={2500}
                      decimals={0}
                      onChange={(val) =>
                        onChangeConfig({
                          ...config,
                          fgts: { ...config.fgts, initialBalance: val },
                        })
                      }
                    />

                    <div className="field">
                      <span className="field-label">Modalidade de uso do FGTS</span>
                      <SegmentedControl
                        ariaLabel="Modalidade de uso do FGTS"
                        fullWidth
                        size="sm"
                        value={config.fgts.mode}
                        onChange={(mode) =>
                          onChangeConfig({ ...config, fgts: { ...config.fgts, mode } })
                        }
                        options={[
                          { value: "balance_24m", label: "Saldo (24m)" },
                          { value: "monthly_cap_80", label: "Mensal (8%)" },
                        ]}
                      />
                      <span className="field-hint">
                        {config.fgts.mode === "balance_24m"
                          ? "Acumula 8% da renda bruta + 3% a.a. + TR e amortiza o saldo devedor a cada 24 meses (regra Caixa)."
                          : "Abate mensalmente até 8% da renda bruta, respeitando o limite legal de 80% do valor da prestação."}
                      </span>
                    </div>
                  </div>
                ) : null}

                {config.extraAmortizationMonthly > 0 ||
                (config.fgts.enabled && config.fgts.mode === "balance_24m") ? (
                  <div className="field">
                    <span className="field-label">Estratégia da amortização extra</span>
                    <SegmentedControl
                      ariaLabel="Estratégia de amortização extra"
                      fullWidth
                      size="sm"
                      value={config.extraAmortizationMode}
                      onChange={(extraAmortizationMode) =>
                        onChangeConfig({ ...config, extraAmortizationMode })
                      }
                      options={[
                        { value: "reduce_term", label: "Reduzir prazo" },
                        { value: "reduce_installment", label: "Reduzir parcela" },
                      ]}
                    />
                  </div>
                ) : null}
              </div>
            </>
          ) : null}

          {activeTab === "modalities" ? (
            <>
              <div className="callout">
                Marque as linhas para exibir no gráfico e clique na seta para editar{" "}
                <strong>taxa, subsídio, tarifas e prazo próprio</strong>.
              </div>

              {GROUP_META.map((group) => {
                const items = PRESETS.filter((p) => p.group === group.key);
                return (
                  <div key={group.key} className="sidebar-section">
                    <h3 className="sidebar-section-title">{group.label}</h3>
                    {items.map((preset) => {
                      const override = config.overrides[preset.id];
                      if (!override) return null;
                      const color = getPresetColor(preset.colorToken);
                      const isExpanded = expandedPresetId === preset.id;
                      return (
                        <div
                          key={preset.id}
                          className={`preset-item ${override.enabled ? "is-enabled" : ""}`}
                        >
                          <div className="preset-item-head">
                            <Checkbox
                              checked={override.enabled}
                              accentColor={color}
                              ariaLabel={`Incluir ${preset.name} no gráfico`}
                              onChange={(checked) =>
                                updateOverride(preset.id, { enabled: checked })
                              }
                            />
                            <div className="preset-item-meta">
                              <div className="preset-item-title">
                                <span
                                  className="color-dot"
                                  style={{ backgroundColor: color, width: 8, height: 8 }}
                                />
                                <span>{preset.name}</span>
                              </div>
                              <div className="preset-item-sub">
                                {preset.kind === "consortium"
                                  ? `Adm ${formatPercent(config.consortium.adminFeeTotalPercent, 1)} + INCC · ${config.consortium.termMonths}m`
                                  : `${formatPercent(override.annualInterestPercent)} a.a. + TR${override.subsidy > 0 ? ` · Sub. ${formatBRL(override.subsidy)}` : ""}`}
                              </div>
                            </div>
                            <button
                              type="button"
                              className="btn btn-ghost btn-icon btn-sm"
                              aria-expanded={isExpanded}
                              aria-label={`Editar parâmetros de ${preset.name}`}
                              onClick={() => setExpandedPresetId(isExpanded ? null : preset.id)}
                            >
                              <ChevronDown
                                size={15}
                                style={{
                                  transform: isExpanded ? "rotate(180deg)" : "none",
                                  transition: "transform 140ms ease",
                                }}
                              />
                            </button>
                          </div>

                          {isExpanded ? (
                            <div className="preset-item-body">
                              <p className="field-hint" style={{ margin: 0 }}>
                                {preset.description}
                              </p>

                              {preset.kind === "financing" ? (
                                <>
                                  <div className="grid-2">
                                    <NumberInput
                                      label="Juros anual"
                                      suffix="% a.a."
                                      compact
                                      value={override.annualInterestPercent}
                                      min={0}
                                      max={40}
                                      step={0.05}
                                      decimals={2}
                                      onChange={(val) =>
                                        updateOverride(preset.id, { annualInterestPercent: val })
                                      }
                                    />
                                    <NumberInput
                                      label="Subsídio"
                                      prefix="R$"
                                      compact
                                      value={override.subsidy}
                                      min={0}
                                      max={200000}
                                      step={1000}
                                      decimals={0}
                                      onChange={(val) =>
                                        updateOverride(preset.id, { subsidy: val })
                                      }
                                    />
                                  </div>
                                  <div className="grid-2">
                                    <NumberInput
                                      label="Tarifa Adm./mês"
                                      prefix="R$"
                                      compact
                                      value={override.monthlyAdminFee}
                                      min={0}
                                      max={500}
                                      step={5}
                                      decimals={2}
                                      onChange={(val) =>
                                        updateOverride(preset.id, { monthlyAdminFee: val })
                                      }
                                    />
                                    <NumberInput
                                      label="Avaliação inicial"
                                      prefix="R$"
                                      compact
                                      value={override.upfrontEvaluationFee}
                                      min={0}
                                      max={20000}
                                      step={100}
                                      decimals={2}
                                      onChange={(val) =>
                                        updateOverride(preset.id, { upfrontEvaluationFee: val })
                                      }
                                    />
                                  </div>
                                  <div className="grid-2">
                                    <NumberInput
                                      label="TAC (se houver)"
                                      prefix="R$"
                                      compact
                                      value={override.tacFee}
                                      min={0}
                                      max={20000}
                                      step={100}
                                      decimals={2}
                                      onChange={(val) => updateOverride(preset.id, { tacFee: val })}
                                    />
                                    <NumberInput
                                      label="Prazo próprio"
                                      suffix="m"
                                      compact
                                      value={override.customTermMonths ?? config.termMonths}
                                      min={12}
                                      max={preset.maxTermMonths}
                                      step={12}
                                      decimals={0}
                                      onChange={(val) =>
                                        updateOverride(preset.id, { customTermMonths: val })
                                      }
                                    />
                                  </div>
                                </>
                              ) : (
                                <p className="field-hint" style={{ margin: 0 }}>
                                  Ajuste taxa de administração, fundo de reserva, INCC, lances e
                                  prazo do consórcio na aba <strong>Taxas</strong>.
                                </p>
                              )}

                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => onResetPreset(preset.id)}
                              >
                                <RotateCcw size={12} />
                                <span>Restaurar preset da pesquisa</span>
                              </button>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </>
          ) : null}

          {activeTab === "rates" ? (
            <>
              <div className="sidebar-section">
                <h3 className="sidebar-section-title">Indexadores &amp; Teto SFH</h3>
                <div className="grid-2">
                  <NumberInput
                    label="TR anual"
                    suffix="% a.a."
                    compact
                    value={config.trAnnualPercent}
                    min={0}
                    max={20}
                    step={0.05}
                    decimals={2}
                    hint="Ref. BCB dez/2026: 1,96%"
                    onChange={(val) => onChangeConfig({ ...config, trAnnualPercent: val })}
                  />
                  <NumberInput
                    label="INCC anual"
                    suffix="% a.a."
                    compact
                    value={config.inccAnnualPercent}
                    min={0}
                    max={30}
                    step={0.05}
                    decimals={2}
                    hint="Ref. FGV nov/2026: 6,77%"
                    onChange={(val) => onChangeConfig({ ...config, inccAnnualPercent: val })}
                  />
                </div>
                <div className="grid-2">
                  <NumberInput
                    label="Teto imóvel SFH"
                    prefix="R$"
                    compact
                    value={config.sfhCeilingValue}
                    min={500000}
                    max={10000000}
                    step={50000}
                    decimals={0}
                    onChange={(val) => onChangeConfig({ ...config, sfhCeilingValue: val })}
                  />
                  <NumberInput
                    label="Teto juros SFH"
                    suffix="% a.a."
                    compact
                    value={config.sfhCeilingAnnualRate}
                    min={6}
                    max={24}
                    step={0.5}
                    decimals={1}
                    onChange={(val) => onChangeConfig({ ...config, sfhCeilingAnnualRate: val })}
                  />
                </div>
              </div>

              <hr className="divider" />

              <div className="sidebar-section">
                <h3 className="sidebar-section-title">Seguros Obrigatórios &amp; Tarifas</h3>
                <Switch
                  label="MIP progressivo por idade"
                  description={`Alíquota atual (${config.borrowerAge} anos): ${formatPercent(currentMipRate, 4)} a.m. sobre saldo devedor`}
                  checked={config.useAgeBasedMip}
                  onChange={(checked) => onChangeConfig({ ...config, useAgeBasedMip: checked })}
                />
                <div className="grid-2">
                  <NumberInput
                    label="MIP manual"
                    suffix="% a.m."
                    compact
                    disabled={config.useAgeBasedMip}
                    value={config.customMipMonthlyPercent}
                    min={0}
                    max={1}
                    step={0.001}
                    decimals={4}
                    onChange={(val) => onChangeConfig({ ...config, customMipMonthlyPercent: val })}
                  />
                  <NumberInput
                    label="DFI (imóvel)"
                    suffix="% a.m."
                    compact
                    value={config.dfiMonthlyPercent}
                    min={0}
                    max={0.5}
                    step={0.0005}
                    decimals={4}
                    onChange={(val) => onChangeConfig({ ...config, dfiMonthlyPercent: val })}
                  />
                </div>
                <Switch
                  label="Somar tarifas iniciais no Total"
                  description="Inclui avaliação de engenharia e TAC no custo total pago"
                  checked={config.includeUpfrontFeesInTotal}
                  onChange={(checked) =>
                    onChangeConfig({ ...config, includeUpfrontFeesInTotal: checked })
                  }
                />
              </div>

              <hr className="divider" />

              <div className="sidebar-section">
                <h3 className="sidebar-section-title">Consórcio Imobiliário (INCC)</h3>
                <RangeSlider
                  label="Prazo do grupo"
                  value={config.consortium.termMonths}
                  min={36}
                  max={240}
                  step={1}
                  displayValue={`${config.consortium.termMonths}m (${formatMonthsAsYears(config.consortium.termMonths)})`}
                  onChange={(val) =>
                    onChangeConfig({
                      ...config,
                      consortium: { ...config.consortium, termMonths: val },
                    })
                  }
                />
                <div className="grid-2">
                  <NumberInput
                    label="Taxa Adm. total"
                    suffix="%"
                    compact
                    value={config.consortium.adminFeeTotalPercent}
                    min={0}
                    max={40}
                    step={0.5}
                    decimals={1}
                    onChange={(val) =>
                      onChangeConfig({
                        ...config,
                        consortium: { ...config.consortium, adminFeeTotalPercent: val },
                      })
                    }
                  />
                  <NumberInput
                    label="Fundo de Reserva"
                    suffix="%"
                    compact
                    value={config.consortium.reserveFundPercent}
                    min={0}
                    max={15}
                    step={0.25}
                    decimals={2}
                    onChange={(val) =>
                      onChangeConfig({
                        ...config,
                        consortium: { ...config.consortium, reserveFundPercent: val },
                      })
                    }
                  />
                </div>
                <div className="grid-2">
                  <NumberInput
                    label="Seguro mensal"
                    suffix="% a.m."
                    compact
                    value={config.consortium.insuranceMonthlyPercent}
                    min={0}
                    max={0.5}
                    step={0.005}
                    decimals={3}
                    onChange={(val) =>
                      onChangeConfig({
                        ...config,
                        consortium: { ...config.consortium, insuranceMonthlyPercent: val },
                      })
                    }
                  />
                  <div className="field">
                    <span className="field-label">Correção INCC</span>
                    <SegmentedControl
                      ariaLabel="Frequência de correção INCC"
                      fullWidth
                      size="sm"
                      value={config.consortium.correctionMode}
                      onChange={(correctionMode) =>
                        onChangeConfig({
                          ...config,
                          consortium: { ...config.consortium, correctionMode },
                        })
                      }
                      options={[
                        { value: "annual", label: "Anual" },
                        { value: "monthly", label: "Mensal" },
                      ]}
                    />
                  </div>
                </div>
                <div className="grid-2">
                  <NumberInput
                    label="Lance (% carta)"
                    suffix="%"
                    compact
                    value={config.consortium.bidPercent}
                    min={0}
                    max={70}
                    step={5}
                    decimals={0}
                    onChange={(val) =>
                      onChangeConfig({
                        ...config,
                        consortium: { ...config.consortium, bidPercent: val },
                      })
                    }
                  />
                  <NumberInput
                    label="Mês contemplação"
                    suffix="m"
                    compact
                    value={config.consortium.contemplationMonth}
                    min={1}
                    max={config.consortium.termMonths}
                    step={1}
                    decimals={0}
                    onChange={(val) =>
                      onChangeConfig({
                        ...config,
                        consortium: { ...config.consortium, contemplationMonth: val },
                      })
                    }
                  />
                </div>
                {config.consortium.bidPercent > 0 ? (
                  <div className="grid-2">
                    <SegmentedControl
                      ariaLabel="Tipo do lance"
                      fullWidth
                      size="sm"
                      value={config.consortium.bidType}
                      onChange={(bidType) =>
                        onChangeConfig({
                          ...config,
                          consortium: { ...config.consortium, bidType },
                        })
                      }
                      options={[
                        { value: "own", label: "Próprio" },
                        { value: "embedded", label: "Embutido" },
                      ]}
                    />
                    <SegmentedControl
                      ariaLabel="Estratégia pós-lance"
                      fullWidth
                      size="sm"
                      value={config.consortium.bidStrategy}
                      onChange={(bidStrategy) =>
                        onChangeConfig({
                          ...config,
                          consortium: { ...config.consortium, bidStrategy },
                        })
                      }
                      options={[
                        { value: "reduce_installment", label: "Parcela" },
                        { value: "reduce_term", label: "Prazo" },
                      ]}
                    />
                  </div>
                ) : null}
                <Switch
                  label="Devolver Fundo de Reserva ao final"
                  description="Desconta o FR estimado do total líquido pago ao encerrar o grupo"
                  checked={config.consortium.returnReserveFundAtEnd}
                  onChange={(checked) =>
                    onChangeConfig({
                      ...config,
                      consortium: { ...config.consortium, returnReserveFundAtEnd: checked },
                    })
                  }
                />
              </div>
            </>
          ) : null}

          {activeTab === "selic" ? (
            <>
              <div className="sidebar-section">
                <h3 className="sidebar-section-title">Parâmetros SELIC</h3>
                <div className="grid-2">
                  <NumberInput
                    label="Taxa Selic"
                    suffix="% a.a."
                    compact
                    value={config.selic.annualRatePercent}
                    min={0}
                    max={30}
                    step={0.25}
                    decimals={2}
                    hint="Copom dez/2026: 13,75%"
                    onChange={(val) =>
                      onChangeConfig({
                        ...config,
                        selic: { ...config.selic, annualRatePercent: val },
                      })
                    }
                  />
                  <NumberInput
                    label="% da Selic / CDI"
                    suffix="%"
                    compact
                    value={config.selic.percentOfSelic}
                    min={10}
                    max={150}
                    step={1}
                    decimals={0}
                    hint="Ex.: 100% (Tesouro) ou 110%"
                    onChange={(val) =>
                      onChangeConfig({
                        ...config,
                        selic: { ...config.selic, percentOfSelic: val },
                      })
                    }
                  />
                </div>

                <Switch
                  label="Cobrar taxa de custódia B3"
                  description="0,20% a.a. sobre o excedente isento no Tesouro Selic"
                  checked={config.selic.applyCustodyFee}
                  onChange={(checked) =>
                    onChangeConfig({
                      ...config,
                      selic: { ...config.selic, applyCustodyFee: checked },
                    })
                  }
                />

                {config.selic.applyCustodyFee ? (
                  <div className="grid-2">
                    <NumberInput
                      label="Custódia B3"
                      suffix="% a.a."
                      compact
                      value={config.selic.custodyFeeAnnualPercent}
                      min={0}
                      max={2}
                      step={0.05}
                      decimals={2}
                      onChange={(val) =>
                        onChangeConfig({
                          ...config,
                          selic: { ...config.selic, custodyFeeAnnualPercent: val },
                        })
                      }
                    />
                    <NumberInput
                      label="Isenção B3"
                      prefix="R$"
                      compact
                      value={config.selic.custodyExemptionLimit}
                      min={0}
                      max={500000}
                      step={1000}
                      decimals={0}
                      onChange={(val) =>
                        onChangeConfig({
                          ...config,
                          selic: { ...config.selic, custodyExemptionLimit: val },
                        })
                      }
                    />
                  </div>
                ) : null}
              </div>

              <hr className="divider" />

              <div className="sidebar-section">
                <h3 className="sidebar-section-title">Estratégia de Aportes</h3>
                <NumberInput
                  label="Valor investido inicial"
                  prefix="R$"
                  compact
                  value={
                    config.selic.contributionMode === "fixed" ||
                    config.selic.useCustomInitialDeposit
                      ? config.selic.fixedInitialDeposit
                      : Math.round(referenceInitialDeposit)
                  }
                  min={0}
                  max={50000000}
                  step={5000}
                  decimals={0}
                  hint={
                    config.selic.contributionMode === "fixed" ||
                    config.selic.useCustomInitialDeposit
                      ? "Valor próprio aplicado no mês 0 (ex.: R$ 100.000)."
                      : "Espelhando entrada + tarifas da referência. Digite um valor para personalizar."
                  }
                  onChange={(val) =>
                    onChangeConfig({
                      ...config,
                      selic: {
                        ...config.selic,
                        fixedInitialDeposit: val,
                        useCustomInitialDeposit: true,
                      },
                    })
                  }
                />
                {config.selic.useCustomInitialDeposit &&
                config.selic.contributionMode !== "fixed" ? (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ alignSelf: "flex-start", marginTop: "-0.35rem" }}
                    onClick={() =>
                      onChangeConfig({
                        ...config,
                        selic: { ...config.selic, useCustomInitialDeposit: false },
                      })
                    }
                  >
                    <RotateCcw size={12} />
                    <span>Usar entrada da referência ({formatBRL(referenceInitialDeposit)})</span>
                  </button>
                ) : null}

                <Switch
                  label="Incluir aportes mensais"
                  description="Desative para simular apenas o valor investido inicial rendendo"
                  checked={config.selic.enableMonthlyContributions}
                  onChange={(checked) =>
                    onChangeConfig({
                      ...config,
                      selic: { ...config.selic, enableMonthlyContributions: checked },
                    })
                  }
                />

                <Switch
                  label="Pagar parcela com rendimento mensal"
                  description="Resgata (FIFO + IR) o saldo da SELIC para abater a parcela da referência"
                  checked={config.selic.payInstallmentFromYield}
                  onChange={(checked) =>
                    onChangeConfig({
                      ...config,
                      selic: {
                        ...config.selic,
                        payInstallmentFromYield: checked,
                        enableMonthlyContributions:
                          checked && config.selic.contributionMode === "mirror"
                            ? false
                            : config.selic.enableMonthlyContributions,
                      },
                    })
                  }
                />

                {config.selic.payInstallmentFromYield ? (
                  <div
                    style={{
                      paddingLeft: "0.75rem",
                      borderLeft: "2px solid var(--accent-border)",
                    }}
                  >
                    <Switch
                      label="Usar principal se faltar rendimento"
                      description="Paga a parcela mesmo acima do rendimento mensal, reduzindo o total investido até zerar"
                      checked={config.selic.allowPrincipalDrawdown}
                      onChange={(checked) =>
                        onChangeConfig({
                          ...config,
                          selic: { ...config.selic, allowPrincipalDrawdown: checked },
                        })
                      }
                    />
                  </div>
                ) : null}

                <CustomSelect
                  label="Modo de aporte"
                  compact
                  value={config.selic.contributionMode}
                  onChange={(mode) =>
                    onChangeConfig({
                      ...config,
                      selic: { ...config.selic, contributionMode: mode },
                    })
                  }
                  options={[
                    {
                      value: "mirror",
                      label: "Espelhar financiamento",
                      description: "Entrada inicial + exatamente a mesma parcela mensal",
                    },
                    {
                      value: "fixed",
                      label: "Aporte personalizado fixo",
                      description: "Valor inicial e mensal definidos manualmente",
                    },
                    {
                      value: "rent_diff",
                      label: "Aluguel + Diferença",
                      description: "Aporta parcela menos aluguel mensal ajustado",
                    },
                  ]}
                />

                {config.selic.contributionMode === "fixed" ? (
                  <NumberInput
                    label="Aporte mensal"
                    prefix="R$"
                    compact
                    disabled={!config.selic.enableMonthlyContributions}
                    value={config.selic.fixedMonthlyDeposit}
                    min={0}
                    max={500000}
                    step={250}
                    decimals={0}
                    onChange={(val) =>
                      onChangeConfig({
                        ...config,
                        selic: { ...config.selic, fixedMonthlyDeposit: val },
                      })
                    }
                  />
                ) : null}

                {config.selic.contributionMode !== "fixed" ||
                config.selic.payInstallmentFromYield ? (
                  <CustomSelect
                    label="Modalidade de referência"
                    compact
                    value={config.referenceModalityId}
                    options={refModalityOptions}
                    onChange={(referenceModalityId) =>
                      onChangeConfig({ ...config, referenceModalityId })
                    }
                  />
                ) : null}

                {config.selic.payInstallmentFromYield ? (
                  <div
                    className={`callout ${selicDepletionMonth !== null ? "callout-warning" : ""}`}
                  >
                    {config.selic.allowPrincipalDrawdown
                      ? "Quando o rendimento mensal não cobrir a parcela, o saldo investido é resgatado (FIFO + IR) até zerar; depois disso, a parcela volta a sair do bolso."
                      : "O rendimento líquido mensal abate até 100% da parcela da modalidade de referência sem retirar o principal investido; qualquer diferença sai do bolso."}
                    {selicDepletionMonth !== null ? (
                      <>
                        {" "}
                        <strong>Saldo esgotado no mês {selicDepletionMonth}.</strong>
                      </>
                    ) : null}
                  </div>
                ) : null}

                {config.selic.contributionMode === "rent_diff" &&
                config.selic.enableMonthlyContributions ? (
                  <div className="grid-2">
                    <NumberInput
                      label="Aluguel inicial"
                      prefix="R$"
                      compact
                      value={config.selic.monthlyRent}
                      min={0}
                      max={100000}
                      step={100}
                      decimals={0}
                      onChange={(val) =>
                        onChangeConfig({
                          ...config,
                          selic: { ...config.selic, monthlyRent: val },
                        })
                      }
                    />
                    <NumberInput
                      label="Reajuste anual"
                      suffix="% a.a."
                      compact
                      value={config.selic.rentAnnualAdjustmentPercent}
                      min={0}
                      max={25}
                      step={0.5}
                      decimals={1}
                      onChange={(val) =>
                        onChangeConfig({
                          ...config,
                          selic: { ...config.selic, rentAnnualAdjustmentPercent: val },
                        })
                      }
                    />
                  </div>
                ) : null}
              </div>

              <hr className="divider" />

              <div className="sidebar-section">
                <h3 className="sidebar-section-title">Tabela Regressiva de IR</h3>
                <div className="equation-box" style={{ padding: "0.5rem 0.7rem" }}>
                  {credimoData.irRegressiveBrackets.map((b) => (
                    <div
                      key={b.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "0.75rem",
                        padding: "0.22rem 0",
                        borderBottom:
                          b.id === "ir-over" ? "none" : "1px solid var(--border-subtle)",
                      }}
                    >
                      <span style={{ color: "var(--text-secondary)" }}>{b.label}</span>
                      <strong className="tabular">{formatPercent(b.ratePercent, 1)}</strong>
                    </div>
                  ))}
                </div>
                <span className="field-hint">
                  Aplicado individualmente sobre o lucro de cada lote conforme o tempo decorrido
                  desde o aporte.
                </span>
              </div>
            </>
          ) : null}

          {activeTab === "sources" ? (
            <>
              <div className="sidebar-section">
                <h3 className="sidebar-section-title">Cenários Salvos ({savedScenarios.length})</h3>
                <form
                  className="scenario-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = newScenarioName.trim();
                    onSaveScenario(
                      trimmed.length > 0 ? trimmed : `Cenário ${savedScenarios.length + 1}`,
                    );
                    setNewScenarioName("");
                  }}
                >
                  <div className="input-shell is-compact" style={{ flex: 1 }}>
                    <input
                      type="text"
                      className="input-native"
                      maxLength={60}
                      placeholder="Nome (ex.: Apê 400k + FGTS)"
                      aria-label="Nome do cenário para salvar"
                      value={newScenarioName}
                      onChange={(e) => setNewScenarioName(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm">
                    <Save size={13} />
                    <span>Salvar</span>
                  </button>
                </form>

                <div className="grid-2">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={savedScenarios.length === 0}
                    onClick={handleExportAllScenarios}
                    aria-label="Exportar todos os cenários"
                  >
                    <Download size={13} />
                    <span>Exportar todos</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => scenariosFileInputRef.current?.click()}
                    aria-label="Importar cenários"
                  >
                    <Upload size={13} />
                    <span>Importar cenários</span>
                  </button>
                  <input
                    ref={scenariosFileInputRef}
                    type="file"
                    accept="application/json,.json"
                    aria-label="Selecionar arquivo JSON de cenários"
                    className="sr-only"
                    onChange={(e) => {
                      void handleImportScenariosFile(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </div>
                {scenarioFeedback ? (
                  <span
                    className="field-hint"
                    role="status"
                    style={{
                      color: scenarioFeedback.tone === "error" ? "var(--danger)" : "var(--success)",
                      fontWeight: 600,
                    }}
                  >
                    {scenarioFeedback.text}
                  </span>
                ) : null}

                {savedScenarios.length === 0 ? (
                  <span className="field-hint">
                    Nenhum cenário salvo ainda. Dê um nome acima para salvar sua simulação atual no
                    navegador e poder comparar, clonar ou restaurar depois.
                  </span>
                ) : (
                  <div className="scenario-list">
                    {savedScenarios.map((scenario) => {
                      const isActive = scenario.id === activeScenarioId;
                      const isEditing = editingScenarioId === scenario.id;
                      const updatedLabel = new Date(scenario.updatedAt).toLocaleString("pt-BR", {
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      });
                      return (
                        <article
                          key={scenario.id}
                          className={`scenario-card ${isActive ? "is-active" : ""}`}
                        >
                          <div className="scenario-head">
                            {isEditing ? (
                              <form
                                className="scenario-form"
                                style={{ flex: 1 }}
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  onRenameScenario(scenario.id, editingScenarioName);
                                  setEditingScenarioId(null);
                                }}
                              >
                                <div className="input-shell is-compact" style={{ flex: 1 }}>
                                  <input
                                    type="text"
                                    className="input-native"
                                    maxLength={60}
                                    aria-label="Novo nome do cenário"
                                    value={editingScenarioName}
                                    onChange={(e) => setEditingScenarioName(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Escape") {
                                        setEditingScenarioId(null);
                                      }
                                    }}
                                  />
                                </div>
                                <button
                                  type="submit"
                                  className="btn btn-primary btn-icon btn-sm"
                                  aria-label="Confirmar novo nome"
                                >
                                  <Check size={13} />
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-icon btn-sm"
                                  aria-label="Cancelar renomeação"
                                  onClick={() => setEditingScenarioId(null)}
                                >
                                  <X size={13} />
                                </button>
                              </form>
                            ) : (
                              <>
                                <div style={{ minWidth: 0 }}>
                                  <div className="scenario-name">{scenario.name}</div>
                                  <div className="scenario-meta">
                                    {formatCompactBRL(scenario.config.propertyValue)} ·{" "}
                                    {scenario.config.downPaymentPercent}% ent. ·{" "}
                                    {formatMonthsAsYears(scenario.config.termMonths)} ·{" "}
                                    {scenario.config.amortizationSystem} · {updatedLabel}
                                  </div>
                                </div>
                                {isActive ? (
                                  <span
                                    className="badge badge-accent"
                                    style={{ height: 18, fontSize: "0.64rem" }}
                                  >
                                    Ativo
                                  </span>
                                ) : null}
                              </>
                            )}
                          </div>

                          <div className="scenario-actions">
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => onLoadScenario(scenario)}
                              aria-label={`Carregar cenário ${scenario.name}`}
                            >
                              <FolderOpen size={12} />
                              <span>Carregar</span>
                            </button>
                            {isActive ? (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => onUpdateScenario(scenario.id)}
                                aria-label={`Atualizar cenário ${scenario.name}`}
                              >
                                <Save size={12} />
                                <span>Atualizar</span>
                              </button>
                            ) : null}
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => onCloneScenario(scenario)}
                              aria-label={`Clonar cenário ${scenario.name}`}
                              title="Clonar cenário"
                            >
                              <Copy size={12} />
                              <span>Clonar</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-icon btn-sm"
                              onClick={() => {
                                setEditingScenarioId(scenario.id);
                                setEditingScenarioName(scenario.name);
                              }}
                              aria-label={`Renomear cenário ${scenario.name}`}
                              title="Renomear"
                            >
                              <Pencil size={12} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-icon btn-sm"
                              onClick={() => handleExportSingleScenario(scenario)}
                              aria-label={`Exportar cenário ${scenario.name}`}
                              title="Exportar cenário (JSON)"
                            >
                              <Download size={12} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-danger-ghost btn-icon btn-sm"
                              style={{ marginLeft: "auto" }}
                              onClick={() => onDeleteScenario(scenario.id)}
                              aria-label={`Excluir cenário ${scenario.name}`}
                              title="Excluir"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              <hr className="divider" />

              <div className="sidebar-section">
                <h3 className="sidebar-section-title">Configuração Atual (JSON)</h3>
                <div className="callout">
                  Todas as constantes, faixas MCMV, taxas bancárias, médias ABAC, MIP/DFI, Selic,
                  TR, INCC e IR vêm do arquivo único{" "}
                  <code style={{ fontFamily: "var(--font-mono)" }}>src/data/credimo-data.json</code>
                  .
                </div>
                <div className="grid-2">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleExportConfig}
                  >
                    <Download size={13} />
                    <span>Exportar JSON</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={13} />
                    <span>Importar JSON</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json"
                    className="sr-only"
                    onChange={(e) => {
                      void handleImportFile(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </div>
                {importMessage ? <span className="field-hint">{importMessage}</span> : null}
                <button type="button" className="btn btn-primary btn-sm" onClick={onResetDefaults}>
                  <RotateCcw size={13} />
                  <span>Restaurar todos os presets</span>
                </button>
              </div>

              <hr className="divider" />

              <div className="sidebar-section">
                <h3 className="sidebar-section-title">Tabela MIP por Idade (Ref.)</h3>
                <div className="equation-box" style={{ padding: "0.45rem 0.65rem" }}>
                  {credimoData.mipAgeBrackets.map((b) => (
                    <div
                      key={b.minAge}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "0.72rem",
                        padding: "0.18rem 0",
                      }}
                    >
                      <span style={{ color: "var(--text-secondary)" }}>
                        {b.minAge} a {b.maxAge} anos
                      </span>
                      <strong className="tabular">{formatPercent(b.monthlyPercent, 4)} a.m.</strong>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : null}
        </div>
      </aside>
    </>
  );
}
