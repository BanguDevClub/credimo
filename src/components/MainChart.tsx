import { Filter, Layers, TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatBRL, formatCompactBRL, formatMonthsAsYears, formatPercent } from "../engine/format";
import type {
  ChartDisplayFilters,
  ModalityResult,
  PresetGroup,
  SelicResult,
  TimeRangeFilter,
  ViewMode,
} from "../types/simulation";
import { CustomSelect, type SelectOption } from "./ui/CustomSelect";
import { RangeSlider } from "./ui/RangeSlider";
import { Switch } from "./ui/Switch";

interface MainChartProps {
  mode: ViewMode;
  onChangeMode: (next: ViewMode) => void;
  visibleModalities: readonly ModalityResult[];
  selicResult: SelicResult;
  maxHorizon: number;
  timeRange: TimeRangeFilter;
  onChangeTimeRange: (next: TimeRangeFilter) => void;
  filters: ChartDisplayFilters;
  onChangeFilters: (next: ChartDisplayFilters) => void;
  crossoverMonth: number | null;
  referenceModality: ModalityResult | undefined;
}

const GROUP_LABELS: { key: PresetGroup; label: string }[] = [
  { key: "mcmv", label: "MCMV" },
  { key: "fgts", label: "Pró-Cotista" },
  { key: "bank", label: "Bancos" },
  { key: "consortium", label: "Consórcio" },
];

const TIME_PRESETS: { key: TimeRangeFilter["preset"]; label: string; months: number | null }[] = [
  { key: "all", label: "Tudo", months: null },
  { key: "1y", label: "1 ano", months: 12 },
  { key: "5y", label: "5 anos", months: 60 },
  { key: "10y", label: "10 anos", months: 120 },
  { key: "20y", label: "20 anos", months: 240 },
];

interface TooltipPayloadEntry {
  dataKey?: string | number;
  name?: string;
  value?: number;
  color?: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string | number;
  groupByYear: boolean;
}

function RichChartTooltip({ active, payload, label, groupByYear }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const numLabel = Number(label);
  const titleText = groupByYear
    ? `Ano ${numLabel} (mês ${numLabel * 12})`
    : `Mês ${numLabel} · ${formatMonthsAsYears(numLabel)}`;

  const valid = payload
    .filter((item) => typeof item.value === "number" && Number.isFinite(item.value))
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-title">
        <span>{titleText}</span>
      </div>
      {valid.map((entry) => (
        <div key={String(entry.dataKey)} className="chart-tooltip-row">
          <span className="chart-tooltip-name">
            <span
              className="color-dot"
              style={{
                backgroundColor: entry.color ?? "#60A5FA",
                width: 8,
                height: 8,
              }}
            />
            <span>{entry.name}</span>
          </span>
          <span className="chart-tooltip-val">{formatBRL(entry.value ?? 0)}</span>
        </div>
      ))}
    </div>
  );
}

const COMP_COLORS = {
  amortization: "#0F4C81",
  extraAmortization: "#0891B2",
  fgtsAmortization: "#D97706",
  interest: "#DC2626",
  correction: "#B45309",
  insurance: "#7C3AED",
  fees: "#0284C7",
  reserveFund: "#0D9488",
  netYield: "#15803D",
  ir: "#B91C1C",
  custody: "#D97706",
};

export function MainChart({
  mode,
  onChangeMode,
  visibleModalities,
  selicResult,
  maxHorizon,
  timeRange,
  onChangeTimeRange,
  filters,
  onChangeFilters,
  crossoverMonth,
  referenceModality,
}: MainChartProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const clampedStart = Math.max(1, Math.min(timeRange.startMonth, maxHorizon));
  const clampedEnd = Math.max(clampedStart, Math.min(timeRange.endMonth, maxHorizon));

  const isRefFinancing = referenceModality?.preset.kind === "financing";
  const showAmortBars =
    mode === "installment" && filters.showAmortizationBreakdown && isRefFinancing;

  // Build points for Total and Installment modes
  const chartData = useMemo(() => {
    if (mode === "composition") return [];
    const points: Record<string, number>[] = [];

    for (let month = clampedStart; month <= clampedEnd; month += 1) {
      const refRow = referenceModality?.rows[month - 1];
      const hasFgtsThisMonth = (refRow?.fgtsAmortization ?? 0) > 0;
      if (
        filters.groupByYear &&
        month !== clampedEnd &&
        month % 12 !== 0 &&
        month !== clampedStart &&
        !hasFgtsThisMonth
      ) {
        continue;
      }

      const row: Record<string, number> = {
        x: filters.groupByYear ? Math.ceil(month / 12) : month,
        month,
      };

      for (const mod of visibleModalities) {
        const modRow = mod.rows[month - 1];
        const lastRow = mod.rows[mod.rows.length - 1];
        if (mode === "total") {
          const baseTotal = modRow ? modRow.cumulativePaid : (lastRow?.cumulativePaid ?? 0);
          const extraDown = filters.showDownPaymentInTotal ? mod.downPaymentAmount : 0;
          const returnCredit = !modRow && mod.reserveFundReturned > 0 ? mod.reserveFundReturned : 0;
          row[mod.preset.id] = Math.max(0, baseTotal + extraDown - returnCredit);
        } else {
          row[mod.preset.id] = modRow ? modRow.installment : 0;
        }
      }

      if (showAmortBars && refRow && referenceModality?.preset.kind === "financing") {
        const fgtsThisMonth = refRow.fgtsAmortization;
        const extraThisMonth = refRow.extraAmortization;
        const monthlyPaidSameBar =
          fgtsThisMonth > 0 &&
          refRow.closingBalance ===
            Math.max(0, refRow.correctedBalance - refRow.amortization - extraThisMonth);
        row.refRegularAmort = monthlyPaidSameBar
          ? Math.max(0, refRow.amortization - fgtsThisMonth)
          : refRow.amortization;
        row.refExtraAmort = extraThisMonth;
        row.refFgtsAmort = fgtsThisMonth;
      }

      const selicRow = selicResult.rows[month - 1];
      if (selicRow && filters.showSelic) {
        if (mode === "total") {
          row.selicNet = selicRow.netCumulativeYield;
          if (filters.showSelicGross) {
            row.selicGross = selicRow.grossCumulativeYield;
          }
          if (filters.showTotalWealthOverlay) {
            row.selicTotalWealth = selicRow.netBalance;
          }
        } else {
          row.selicNet = Math.max(0, selicRow.netMonthlyYield);
          if (filters.showSelicGross) {
            row.selicGross = Math.max(0, selicRow.grossMonthlyYield);
          }
          if (selicResult.payInstallmentFromYield) {
            row.outOfPocket = Math.max(0, selicRow.outOfPocketInstallment);
          }
        }
      }

      points.push(row);
    }

    return points;
  }, [
    mode,
    clampedStart,
    clampedEnd,
    visibleModalities,
    referenceModality,
    showAmortBars,
    selicResult,
    filters.groupByYear,
    filters.showDownPaymentInTotal,
    filters.showSelic,
    filters.showSelicGross,
    filters.showTotalWealthOverlay,
  ]);

  // Composition mode data
  const compositionOptions: SelectOption[] = useMemo(() => {
    const items: SelectOption[] = visibleModalities.map((m) => ({
      value: m.preset.id,
      label: m.preset.name,
      description:
        m.preset.kind === "consortium"
          ? "INCC + Taxa Adm + FR"
          : `${formatPercent(m.annualInterestPercent)} a.a. + TR`,
      dotColor: m.colorHex,
    }));
    items.push({
      value: "selic",
      label: "SELIC (Rendimento Líquido vs IR/B3)",
      description: `Ref.: ${selicResult.referenceModalityName}`,
      dotColor: "#15803D",
    });
    return items;
  }, [visibleModalities, selicResult.referenceModalityName]);

  const activeCompositionId = useMemo(() => {
    if (filters.selectedCompositionId === "selic") return "selic";
    if (visibleModalities.some((m) => m.preset.id === filters.selectedCompositionId)) {
      return filters.selectedCompositionId;
    }
    return visibleModalities[0]?.preset.id ?? "selic";
  }, [filters.selectedCompositionId, visibleModalities]);

  const activeCompositionModality = visibleModalities.find(
    (m) => m.preset.id === activeCompositionId,
  );

  const compositionSeries = useMemo(() => {
    if (mode !== "composition") return [];
    const data: Record<string, number>[] = [];

    if (activeCompositionId === "selic") {
      for (let month = clampedStart; month <= clampedEnd; month += 1) {
        if (filters.groupByYear && month % 12 !== 0 && month !== clampedEnd) continue;
        const r = selicResult.rows[month - 1];
        if (!r) continue;
        data.push({
          x: filters.groupByYear ? Math.ceil(month / 12) : month,
          netYield: Math.max(0, r.netCumulativeYield),
          ir: Math.max(0, r.irProvision),
          custody: Math.max(0, r.custodyFeeCumulative),
        });
      }
      return data;
    }

    if (!activeCompositionModality) return [];
    const rows = activeCompositionModality.rows;

    if (filters.groupByYear) {
      const startYear = Math.ceil(clampedStart / 12);
      const endYear = Math.ceil(clampedEnd / 12);
      for (let year = startYear; year <= endYear; year += 1) {
        let amort = 0;
        let extraAmort = 0;
        let fgtsAmort = 0;
        let interest = 0;
        let insurance = 0;
        let fees = 0;
        let reserve = 0;
        let correction = 0;
        let found = false;
        for (const r of rows) {
          if (r.year === year && r.month >= clampedStart && r.month <= clampedEnd) {
            amort += r.amortization;
            extraAmort += r.extraAmortization;
            fgtsAmort += r.fgtsAmortization;
            interest += r.interest;
            insurance += r.mipInsurance + r.dfiInsurance;
            fees += r.adminFee;
            reserve += r.reserveFund;
            correction += r.monetaryCorrection;
            found = true;
          }
        }
        if (found) {
          data.push({
            x: year,
            amortization: amort,
            extraAmortization: extraAmort,
            fgtsAmortization: fgtsAmort,
            interest,
            correction,
            insurance,
            fees,
            reserveFund: reserve,
          });
        }
      }
    } else {
      for (let month = clampedStart; month <= clampedEnd; month += 1) {
        const r = rows[month - 1];
        if (!r) continue;
        data.push({
          x: month,
          amortization: r.amortization,
          extraAmortization: r.extraAmortization,
          fgtsAmortization: r.fgtsAmortization,
          interest: r.interest,
          correction: r.monetaryCorrection,
          insurance: r.mipInsurance + r.dfiInsurance,
          fees: r.adminFee,
          reserveFund: r.reserveFund,
        });
      }
    }

    return data;
  }, [
    mode,
    activeCompositionId,
    activeCompositionModality,
    selicResult,
    clampedStart,
    clampedEnd,
    filters.groupByYear,
  ]);

  const breakdownItems = useMemo(() => {
    if (activeCompositionId === "selic") {
      const endRow =
        selicResult.rows[clampedEnd - 1] ?? selicResult.rows[selicResult.rows.length - 1];
      if (!endRow) return [];
      const grossPlusCustody =
        endRow.netCumulativeYield + endRow.irProvision + endRow.custodyFeeCumulative;
      const denom = Math.max(1, grossPlusCustody);
      return [
        {
          key: "netYield",
          label: "Rendimento Líquido",
          value: endRow.netCumulativeYield,
          pct: (endRow.netCumulativeYield / denom) * 100,
          color: COMP_COLORS.netYield,
        },
        {
          key: "ir",
          label: "Imposto de Renda (IR regressivo)",
          value: endRow.irProvision,
          pct: (endRow.irProvision / denom) * 100,
          color: COMP_COLORS.ir,
        },
        {
          key: "custody",
          label: "Taxa de Custódia B3",
          value: endRow.custodyFeeCumulative,
          pct: (endRow.custodyFeeCumulative / denom) * 100,
          color: COMP_COLORS.custody,
        },
      ];
    }

    if (!activeCompositionModality) return [];
    const m = activeCompositionModality;
    let amort = 0;
    let extraAmort = 0;
    let fgtsAmort = 0;
    let interest = 0;
    let insurance = 0;
    let fees = m.upfrontFees && clampedStart === 1 ? m.upfrontFees : 0;
    let reserve = 0;
    let correction = 0;
    for (const r of m.rows) {
      if (r.month < clampedStart || r.month > clampedEnd) continue;
      amort += r.amortization;
      extraAmort += r.extraAmortization;
      fgtsAmort += r.fgtsAmortization;
      interest += r.interest;
      insurance += r.mipInsurance + r.dfiInsurance;
      fees += r.adminFee;
      reserve += r.reserveFund;
      correction += r.monetaryCorrection;
    }
    const denom = Math.max(
      1,
      amort + extraAmort + fgtsAmort + interest + insurance + fees + reserve,
    );
    const items = [
      {
        key: "amortization",
        label: "Amortização Regular",
        value: amort,
        pct: (amort / denom) * 100,
        color: COMP_COLORS.amortization,
      },
      {
        key: "extraAmortization",
        label: "Amortização Extra (Própria)",
        value: extraAmort,
        pct: (extraAmort / denom) * 100,
        color: COMP_COLORS.extraAmortization,
      },
      {
        key: "fgtsAmortization",
        label: "Amortização / Abatimento FGTS",
        value: fgtsAmort,
        pct: (fgtsAmort / denom) * 100,
        color: COMP_COLORS.fgtsAmortization,
      },
      {
        key: "interest",
        label: "Juros",
        value: interest,
        pct: (interest / denom) * 100,
        color: COMP_COLORS.interest,
      },
      {
        key: "insurance",
        label: m.preset.kind === "consortium" ? "Seguro Prestamista" : "Seguros (MIP + DFI)",
        value: insurance,
        pct: (insurance / denom) * 100,
        color: COMP_COLORS.insurance,
      },
      {
        key: "fees",
        label:
          m.preset.kind === "consortium" ? "Taxa de Administração" : "Tarifas (Adm + Iniciais)",
        value: fees,
        pct: (fees / denom) * 100,
        color: COMP_COLORS.fees,
      },
    ];
    if (reserve > 0) {
      items.push({
        key: "reserveFund",
        label: "Fundo de Reserva",
        value: reserve,
        pct: (reserve / denom) * 100,
        color: COMP_COLORS.reserveFund,
      });
    }
    if (correction > 0) {
      items.push({
        key: "correction",
        label:
          m.preset.kind === "consortium"
            ? "Correção Monetária (INCC acumulado — memo)"
            : "Correção Monetária (TR sobre saldo — memo)",
        value: correction,
        pct: (correction / Math.max(1, m.financedAmount)) * 100,
        color: COMP_COLORS.correction,
      });
    }
    return items.filter((i) => i.value > 0);
  }, [activeCompositionId, activeCompositionModality, selicResult, clampedStart, clampedEnd]);

  const applyTimePreset = (preset: TimeRangeFilter["preset"], months: number | null) => {
    onChangeTimeRange({
      preset,
      startMonth: 1,
      endMonth: months === null ? maxHorizon : Math.min(maxHorizon, months),
    });
  };

  const toggleGroup = (group: PresetGroup) => {
    onChangeFilters({
      ...filters,
      activeGroups: {
        ...filters.activeGroups,
        [group]: !filters.activeGroups[group],
      },
    });
  };

  const crossoverX =
    crossoverMonth !== null && crossoverMonth >= clampedStart && crossoverMonth <= clampedEnd
      ? filters.groupByYear
        ? Math.ceil(crossoverMonth / 12)
        : crossoverMonth
      : null;

  return (
    <section className="card" aria-label="Gráfico interativo comparativo">
      <div className="card-header">
        <div>
          <h2 className="card-title">
            {mode === "total" ? (
              <>
                <TrendingUp size={17} style={{ color: "var(--accent)" }} />
                Total Acumulado Pago vs. Rendimento Líquido SELIC
              </>
            ) : mode === "installment" ? (
              <>
                <TrendingUp size={17} style={{ color: "var(--accent)" }} />
                {selicResult.payInstallmentFromYield
                  ? "Parcela Mensal vs. Rendimento e Valor do Bolso"
                  : "Parcela Mensal vs. Rendimento Líquido Mensal SELIC"}
              </>
            ) : (
              <>
                <Layers size={17} style={{ color: "var(--accent)" }} />
                Composição Detalhada de Custos e Rendimentos
              </>
            )}
          </h2>
          <p className="card-subtitle">
            {mode === "total"
              ? `Recorte: mês ${clampedStart} ao ${clampedEnd} (${formatMonthsAsYears(clampedEnd)}) · SELIC espelhando ${selicResult.referenceModalityName}`
              : mode === "installment"
                ? `A linha tracejada verde mostra o rendimento líquido mensal da SELIC após IR regressivo e custódia B3`
                : `Decomposição de amortização, juros, seguros, tarifas e correção monetária no recorte selecionado`}
          </p>
        </div>

        <button
          type="button"
          className={`btn btn-sm ${showAdvanced ? "btn-primary" : "btn-secondary"}`}
          aria-expanded={showAdvanced}
          onClick={() => setShowAdvanced((v) => !v)}
        >
          <Filter size={13} />
          <span>Filtros avançados</span>
        </button>
      </div>

      {/* Time-range & Group Filters Toolbar */}
      <div className="chart-toolbar">
        <div className="chart-toolbar-row">
          <fieldset className="chip-group" aria-label="Recortes de tempo">
            <div className="chip-scroll">
              {TIME_PRESETS.map((tp) => (
                <button
                  key={tp.key}
                  type="button"
                  className="chip"
                  aria-pressed={timeRange.preset === tp.key}
                  onClick={() => applyTimePreset(tp.key, tp.months)}
                >
                  {tp.label}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="chip-group" aria-label="Filtrar por grupo">
            <div className="chip-scroll">
              {GROUP_LABELS.map((g) => (
                <button
                  key={g.key}
                  type="button"
                  className="chip"
                  aria-pressed={filters.activeGroups[g.key]}
                  onClick={() => toggleGroup(g.key)}
                >
                  {g.label}
                </button>
              ))}
              {mode !== "composition" ? (
                <button
                  type="button"
                  className="chip chip-selic"
                  aria-pressed={filters.showSelic}
                  onClick={() => onChangeFilters({ ...filters, showSelic: !filters.showSelic })}
                >
                  SELIC
                </button>
              ) : null}
            </div>
          </fieldset>
        </div>

        {showAdvanced ? (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "0.9rem",
              paddingTop: "0.65rem",
              borderTop: "1px solid var(--border-subtle)",
            }}
          >
            <RangeSlider
              label="Mês inicial"
              value={clampedStart}
              min={1}
              max={Math.max(1, clampedEnd - 1)}
              step={1}
              displayValue={`Mês ${clampedStart}`}
              onChange={(next) =>
                onChangeTimeRange({ preset: "custom", startMonth: next, endMonth: clampedEnd })
              }
            />
            <RangeSlider
              label="Mês final"
              value={clampedEnd}
              min={Math.min(maxHorizon, clampedStart + 1)}
              max={maxHorizon}
              step={1}
              displayValue={`Mês ${clampedEnd} (${formatMonthsAsYears(clampedEnd)})`}
              onChange={(next) =>
                onChangeTimeRange({ preset: "custom", startMonth: clampedStart, endMonth: next })
              }
            />
            <Switch
              label="Agrupar por ano"
              description="Reduz ruído visual em prazos longos"
              checked={filters.groupByYear}
              onChange={(checked) => onChangeFilters({ ...filters, groupByYear: checked })}
            />
            <Switch
              label="Somar entrada no Total"
              description="Inclui entrada inicial nas curvas totais"
              checked={filters.showDownPaymentInTotal}
              onChange={(checked) =>
                onChangeFilters({ ...filters, showDownPaymentInTotal: checked })
              }
            />
            <Switch
              label="Mostrar SELIC bruta"
              description="Linha adicional antes do desconto de IR"
              checked={filters.showSelicGross}
              onChange={(checked) => onChangeFilters({ ...filters, showSelicGross: checked })}
            />
            <Switch
              label="Sobrepor patrimônio SELIC"
              description="Principal + rendimento líquido (modo Total)"
              checked={filters.showTotalWealthOverlay}
              onChange={(checked) =>
                onChangeFilters({ ...filters, showTotalWealthOverlay: checked })
              }
            />
            <Switch
              label="Destacar cruzamento"
              description="Marca mês onde SELIC mensal ≥ parcela"
              checked={filters.highlightCrossover}
              onChange={(checked) => onChangeFilters({ ...filters, highlightCrossover: checked })}
            />
            <Switch
              label="Detalhar amortização e FGTS"
              description={
                !isRefFinancing
                  ? "Requer modalidade de referência de financiamento (não consórcio)"
                  : mode !== "installment"
                    ? "Alterna para o modo Parcela e mostra barras de amortização, extra e FGTS"
                    : "Mostra barras de amortização regular, extra e FGTS no gráfico"
              }
              checked={filters.showAmortizationBreakdown}
              onChange={(checked) => {
                onChangeFilters({ ...filters, showAmortizationBreakdown: checked });
                if (checked && mode !== "installment") {
                  onChangeMode("installment");
                }
              }}
            />
          </div>
        ) : null}

        {mode === "composition" ? (
          <div className="composition-select-wrap">
            <CustomSelect
              label="Modalidade analisada na composição"
              compact
              value={activeCompositionId}
              options={compositionOptions}
              onChange={(val) => onChangeFilters({ ...filters, selectedCompositionId: val })}
            />
          </div>
        ) : null}
      </div>

      {/* Main Chart Surface */}
      {mode !== "composition" ? (
        <>
          <div className="chart-area">
            <ResponsiveContainer width="100%" height="100%">
              {mode === "installment" ? (
                <ComposedChart data={chartData} margin={{ top: 10, right: 16, left: 6, bottom: 4 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--chart-grid)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="x"
                    stroke="var(--chart-axis)"
                    tick={{ fill: "var(--chart-axis)", fontSize: 12 }}
                    tickFormatter={(v) => (filters.groupByYear ? `${v}a` : `${v}m`)}
                    minTickGap={24}
                  />
                  <YAxis
                    stroke="var(--chart-axis)"
                    tick={{ fill: "var(--chart-axis)", fontSize: 11.5 }}
                    tickFormatter={(v) => formatCompactBRL(Number(v))}
                    width={84}
                  />
                  <Tooltip
                    content={<RichChartTooltip groupByYear={filters.groupByYear} />}
                    cursor={{ stroke: "var(--border-strong)", strokeDasharray: "4 4" }}
                  />
                  {filters.highlightCrossover && crossoverX !== null ? (
                    <ReferenceLine
                      x={crossoverX}
                      stroke="#15803D"
                      strokeDasharray="4 4"
                      strokeWidth={1.5}
                      label={{
                        value: `Cruzamento (${crossoverMonth}m)`,
                        position: "insideTopRight",
                        fill: "#15803D",
                        fontSize: 11,
                        fontWeight: 700,
                      }}
                    />
                  ) : null}
                  {showAmortBars ? (
                    <>
                      <Bar
                        dataKey="refRegularAmort"
                        stackId="amort"
                        name={`Amort. Regular (${referenceModality?.preset.shortName ?? "Ref."})`}
                        fill={COMP_COLORS.amortization}
                        fillOpacity={0.28}
                        barSize={filters.groupByYear ? 16 : 6}
                        isAnimationActive={false}
                      />
                      <Bar
                        dataKey="refExtraAmort"
                        stackId="amort"
                        name="Amort. Extra (Própria)"
                        fill={COMP_COLORS.extraAmortization}
                        fillOpacity={0.72}
                        barSize={filters.groupByYear ? 16 : 6}
                        isAnimationActive={false}
                      />
                      <Bar
                        dataKey="refFgtsAmort"
                        stackId="amort"
                        name="Amortização / Uso FGTS"
                        fill={COMP_COLORS.fgtsAmortization}
                        fillOpacity={0.88}
                        barSize={filters.groupByYear ? 16 : 6}
                        isAnimationActive={false}
                      />
                    </>
                  ) : null}
                  {visibleModalities.map((mod) => (
                    <Line
                      key={mod.preset.id}
                      type="monotone"
                      dataKey={mod.preset.id}
                      name={mod.preset.shortName}
                      stroke={mod.colorHex}
                      strokeWidth={2.3}
                      dot={false}
                      activeDot={{ r: 5, strokeWidth: 2, stroke: "#FFFFFF" }}
                      isAnimationActive={false}
                    />
                  ))}
                  {filters.showSelic ? (
                    <Line
                      type="monotone"
                      dataKey="selicNet"
                      name="SELIC Rendimento Mensal Líq."
                      stroke="#15803D"
                      strokeWidth={2.8}
                      strokeDasharray="6 4"
                      dot={false}
                      activeDot={{ r: 5, strokeWidth: 2, stroke: "#FFFFFF" }}
                      isAnimationActive={false}
                    />
                  ) : null}
                  {filters.showSelic && selicResult.payInstallmentFromYield ? (
                    <Line
                      type="monotone"
                      dataKey="outOfPocket"
                      name={`Parcela do Bolso (${selicResult.referenceModalityName})`}
                      stroke="#16A34A"
                      strokeWidth={2.2}
                      strokeDasharray="2 3"
                      dot={false}
                      activeDot={{ r: 5, strokeWidth: 2, stroke: "#FFFFFF" }}
                      isAnimationActive={false}
                    />
                  ) : null}
                  {filters.showSelic && filters.showSelicGross ? (
                    <Line
                      type="monotone"
                      dataKey="selicGross"
                      name="SELIC Rendimento Mensal Bruto"
                      stroke="#4ADE80"
                      strokeWidth={1.8}
                      strokeDasharray="3 3"
                      dot={false}
                      activeDot={{ r: 5, strokeWidth: 2, stroke: "#FFFFFF" }}
                      isAnimationActive={false}
                    />
                  ) : null}
                </ComposedChart>
              ) : (
                <LineChart data={chartData} margin={{ top: 10, right: 16, left: 6, bottom: 4 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--chart-grid)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="x"
                    stroke="var(--chart-axis)"
                    tick={{ fill: "var(--chart-axis)", fontSize: 12 }}
                    tickFormatter={(v) => (filters.groupByYear ? `${v}a` : `${v}m`)}
                    minTickGap={24}
                  />
                  <YAxis
                    stroke="var(--chart-axis)"
                    tick={{ fill: "var(--chart-axis)", fontSize: 11.5 }}
                    tickFormatter={(v) => formatCompactBRL(Number(v))}
                    width={84}
                  />
                  <Tooltip
                    content={<RichChartTooltip groupByYear={filters.groupByYear} />}
                    cursor={{ stroke: "var(--border-strong)", strokeDasharray: "4 4" }}
                  />

                  {visibleModalities.map((mod) => (
                    <Line
                      key={mod.preset.id}
                      type="monotone"
                      dataKey={mod.preset.id}
                      name={mod.preset.shortName}
                      stroke={mod.colorHex}
                      strokeWidth={2.3}
                      dot={false}
                      activeDot={{ r: 5, strokeWidth: 2, stroke: "#FFFFFF" }}
                      isAnimationActive={false}
                    />
                  ))}

                  {filters.showSelic ? (
                    <Line
                      type="monotone"
                      dataKey="selicNet"
                      name="SELIC Rendimento Líq."
                      stroke="#15803D"
                      strokeWidth={2.8}
                      strokeDasharray="6 4"
                      dot={false}
                      activeDot={{ r: 5, strokeWidth: 2, stroke: "#FFFFFF" }}
                      isAnimationActive={false}
                    />
                  ) : null}

                  {filters.showSelic && filters.showSelicGross ? (
                    <Line
                      type="monotone"
                      dataKey="selicGross"
                      name="SELIC Rendimento Bruto"
                      stroke="#4ADE80"
                      strokeWidth={1.8}
                      strokeDasharray="3 3"
                      dot={false}
                      isAnimationActive={false}
                    />
                  ) : null}

                  {filters.showSelic && filters.showTotalWealthOverlay ? (
                    <Line
                      type="monotone"
                      dataKey="selicTotalWealth"
                      name="SELIC Patrimônio Líq. (Aportes + Rend.)"
                      stroke="#166534"
                      strokeWidth={2.1}
                      strokeDasharray="10 3 2 3"
                      dot={false}
                      isAnimationActive={false}
                    />
                  ) : null}
                </LineChart>
              )}
            </ResponsiveContainer>
          </div>

          <div className="chart-legend-strip">
            {visibleModalities.map((mod) => (
              <span key={mod.preset.id} className="legend-item">
                <span className="color-dot" style={{ backgroundColor: mod.colorHex }} />
                <span>{mod.preset.shortName}</span>
                {referenceModality?.preset.id === mod.preset.id ? (
                  <span className="badge badge-accent" style={{ height: 16, fontSize: "0.62rem" }}>
                    Ref.
                  </span>
                ) : null}
              </span>
            ))}
            {filters.showSelic ? (
              <span className="legend-item is-selic">
                <span className="color-dash" />
                <span>
                  {mode === "total" ? "SELIC Rend. Líquido Total" : "SELIC Rend. Líquido Mensal"}
                </span>
              </span>
            ) : null}
            {showAmortBars ? (
              <>
                <span className="legend-item">
                  <span
                    className="color-dot"
                    style={{
                      backgroundColor: COMP_COLORS.amortization,
                      opacity: 0.5,
                      borderRadius: 2,
                    }}
                  />
                  <span>Amort. Regular ({referenceModality?.preset.shortName})</span>
                </span>
                {(referenceModality?.totalExtraAmortization ?? 0) > 0 ? (
                  <span className="legend-item">
                    <span
                      className="color-dot"
                      style={{
                        backgroundColor: COMP_COLORS.extraAmortization,
                        borderRadius: 2,
                      }}
                    />
                    <span>Amort. Extra (Própria)</span>
                  </span>
                ) : null}
                {(referenceModality?.totalFgtsAmortization ?? 0) > 0 ? (
                  <span
                    className="legend-item"
                    style={{
                      background: "var(--warning-bg)",
                      color: "var(--warning)",
                      borderColor: "var(--warning-border)",
                    }}
                  >
                    <span
                      className="color-dot"
                      style={{
                        backgroundColor: COMP_COLORS.fgtsAmortization,
                        borderRadius: 2,
                      }}
                    />
                    <span>FGTS ({referenceModality?.preset.shortName})</span>
                  </span>
                ) : null}
              </>
            ) : null}
            {mode === "installment" && filters.showSelic && selicResult.payInstallmentFromYield ? (
              <span className="legend-item is-selic">
                <span
                  className="color-dot"
                  style={{ backgroundColor: "#16A34A", width: 8, height: 8 }}
                />
                <span>Parcela do Bolso ({selicResult.referenceModalityName})</span>
              </span>
            ) : null}
          </div>
        </>
      ) : (
        <div className="composition-grid">
          <div className="composition-chart-area">
            <ResponsiveContainer width="100%" height="100%">
              {activeCompositionId === "selic" ? (
                <AreaChart
                  data={compositionSeries}
                  margin={{ top: 10, right: 12, left: 6, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--chart-grid)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="x"
                    stroke="var(--chart-axis)"
                    tick={{ fill: "var(--chart-axis)", fontSize: 12 }}
                    tickFormatter={(v) => (filters.groupByYear ? `${v}a` : `${v}m`)}
                  />
                  <YAxis
                    stroke="var(--chart-axis)"
                    tick={{ fill: "var(--chart-axis)", fontSize: 11.5 }}
                    tickFormatter={(v) => formatCompactBRL(Number(v))}
                    width={84}
                  />
                  <Tooltip content={<RichChartTooltip groupByYear={filters.groupByYear} />} />
                  <Area
                    type="monotone"
                    dataKey="netYield"
                    stackId="1"
                    name="Rendimento Líquido"
                    stroke={COMP_COLORS.netYield}
                    fill={COMP_COLORS.netYield}
                    fillOpacity={0.78}
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="ir"
                    stackId="1"
                    name="Imposto de Renda (IR)"
                    stroke={COMP_COLORS.ir}
                    fill={COMP_COLORS.ir}
                    fillOpacity={0.72}
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="custody"
                    stackId="1"
                    name="Custódia B3"
                    stroke={COMP_COLORS.custody}
                    fill={COMP_COLORS.custody}
                    fillOpacity={0.75}
                    isAnimationActive={false}
                  />
                </AreaChart>
              ) : (
                <BarChart
                  data={compositionSeries}
                  margin={{ top: 10, right: 12, left: 6, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--chart-grid)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="x"
                    stroke="var(--chart-axis)"
                    tick={{ fill: "var(--chart-axis)", fontSize: 12 }}
                    tickFormatter={(v) => (filters.groupByYear ? `${v}a` : `${v}m`)}
                  />
                  <YAxis
                    stroke="var(--chart-axis)"
                    tick={{ fill: "var(--chart-axis)", fontSize: 11.5 }}
                    tickFormatter={(v) => formatCompactBRL(Number(v))}
                    width={84}
                  />
                  <Tooltip content={<RichChartTooltip groupByYear={filters.groupByYear} />} />
                  <Bar
                    dataKey="amortization"
                    stackId="a"
                    name="Amortização Regular"
                    fill={COMP_COLORS.amortization}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="extraAmortization"
                    stackId="a"
                    name="Amortização Extra (Própria)"
                    fill={COMP_COLORS.extraAmortization}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="fgtsAmortization"
                    stackId="a"
                    name="Amortização / Uso FGTS"
                    fill={COMP_COLORS.fgtsAmortization}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="interest"
                    stackId="a"
                    name="Juros"
                    fill={COMP_COLORS.interest}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="insurance"
                    stackId="a"
                    name={
                      activeCompositionModality?.preset.kind === "consortium"
                        ? "Seguro Prestamista"
                        : "Seguros (MIP + DFI)"
                    }
                    fill={COMP_COLORS.insurance}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="fees"
                    stackId="a"
                    name={
                      activeCompositionModality?.preset.kind === "consortium"
                        ? "Taxa de Administração"
                        : "Tarifa Adm."
                    }
                    fill={COMP_COLORS.fees}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="reserveFund"
                    stackId="a"
                    name="Fundo de Reserva"
                    fill={COMP_COLORS.reserveFund}
                    isAnimationActive={false}
                  />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>

          <div className="breakdown-list">
            <h3 className="card-title" style={{ fontSize: "0.86rem" }}>
              Proporção no recorte ({clampedStart}m–{clampedEnd}m)
            </h3>
            {breakdownItems.map((item) => (
              <div key={item.key} className="breakdown-item">
                <div className="breakdown-item-head">
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                    <span className="color-dot" style={{ backgroundColor: item.color }} />
                    <span style={{ color: "var(--text-secondary)", fontWeight: 600 }}>
                      {item.label}
                    </span>
                  </span>
                  <span className="tabular" style={{ fontWeight: 700, fontSize: "0.78rem" }}>
                    {formatBRL(item.value)}
                  </span>
                </div>
                <div className="breakdown-bar-bg">
                  <div
                    className="breakdown-bar-fill"
                    style={{
                      width: `${Math.min(100, Math.max(2, item.pct))}%`,
                      backgroundColor: item.color,
                    }}
                  />
                </div>
                <span className="field-hint tabular">{formatPercent(item.pct, 1)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
