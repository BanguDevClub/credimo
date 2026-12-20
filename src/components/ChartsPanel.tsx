import { BarChart3, CalendarRange, LineChart as LineChartIcon, TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  Brush,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { INCC_HISTORY_2026, TR_HISTORY_2025, TR_HISTORY_2026 } from "../lib/data.ts";
import { formatBRL, formatBRLCompact } from "../lib/format.ts";
import type { SelicSimulationResult, SimulationResult } from "../types/simulation.ts";
import { Checkbox, SegmentedControl, SliderField } from "./ui/inputs.tsx";
import { Badge, Card, SectionHeading } from "./ui/primitives.tsx";

type ChartTab = "total" | "installment" | "breakdown" | "indexes";
type TimePreset = "all" | "1y" | "5y" | "10y" | "20y" | "custom";

export const SELIC_TOTAL_ID = "selic-total";
export const SELIC_YIELD_TOTAL_ID = "selic-yield-total";
export const SELIC_YIELD_MONTHLY_ID = "selic-yield-monthly";

interface ChartsPanelProps {
  results: SimulationResult[];
  selic: SelicSimulationResult;
  darkMode: boolean;
  visibleIds: Set<string>;
  onToggleId: (id: string) => void;
  onSelectAll: () => void;
}

interface TooltipEntry {
  dataKey?: string;
  name?: string;
  value?: number;
  color?: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string | number;
  mode: "currency" | "percent";
}

function ChartTooltip({ active, payload, label, mode }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const sorted = [...payload].sort((a, b) => (Number(b.value) || 0) - (Number(a.value) || 0));

  return (
    <div className="max-w-xs rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-3 shadow-[var(--shadow-popover)]">
      <div className="mb-2 border-b border-[var(--border-subtle)] pb-1.5 text-xs font-bold text-[var(--text-primary)]">
        {mode === "currency" ? label : `${label}`}
      </div>
      <div className="flex flex-col gap-1.5 max-h-60 overflow-y-auto pr-1">
        {sorted.map((entry) => (
          <div
            key={String(entry.dataKey ?? entry.name)}
            className="flex items-center justify-between gap-4 text-xs"
          >
            <span className="flex items-center gap-1.5 text-[var(--text-secondary)] truncate">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-black/10"
                style={{ backgroundColor: entry.color }}
              />
              <span className="truncate font-medium">{entry.name}</span>
            </span>
            <span className="font-bold font-numeric text-[var(--text-primary)] whitespace-nowrap">
              {mode === "currency"
                ? formatBRL(Number(entry.value) || 0)
                : `${Number(entry.value || 0)
                    .toFixed(3)
                    .replace(".", ",")}%`}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ChartsPanel({
  results,
  selic,
  darkMode,
  visibleIds,
  onToggleId,
  onSelectAll,
}: ChartsPanelProps) {
  const [tab, setTab] = useState<ChartTab>("total");
  const [preset, setPreset] = useState<TimePreset>("all");

  const eligibleResults = useMemo(() => results.filter((r) => r.eligible), [results]);
  const activeResults = useMemo(
    () => eligibleResults.filter((r) => visibleIds.has(r.id)),
    [eligibleResults, visibleIds],
  );

  const showSelicTotal = selic.enabled && tab === "total" && visibleIds.has(SELIC_TOTAL_ID);
  const showSelicYieldTotal =
    selic.enabled && tab === "total" && visibleIds.has(SELIC_YIELD_TOTAL_ID);
  const showSelicYieldMonthly =
    selic.enabled && tab === "installment" && visibleIds.has(SELIC_YIELD_MONTHLY_ID);
  const showSelicInBreakdown =
    selic.enabled && tab === "breakdown" && visibleIds.has(SELIC_TOTAL_ID);

  const selicTotalColor = darkMode ? "#4ADE80" : "#15803D";
  const selicYieldColor = darkMode ? "#22D3EE" : "#0E7490";

  const maxMonths = useMemo(() => {
    const m = eligibleResults.reduce((acc, r) => Math.max(acc, r.effectiveTermMonths), 0);
    const s = selic.enabled ? selic.termMonths : 0;
    return Math.max(12, m, s);
  }, [eligibleResults, selic.enabled, selic.termMonths]);

  const maxYears = Math.max(1, Math.ceil(maxMonths / 12));
  const [customRange, setCustomRange] = useState<[number, number]>([1, maxYears]);

  const [startMonth, endMonth] = useMemo<[number, number]>(() => {
    if (preset === "1y") return [1, Math.min(12, maxMonths)];
    if (preset === "5y") return [1, Math.min(60, maxMonths)];
    if (preset === "10y") return [1, Math.min(120, maxMonths)];
    if (preset === "20y") return [1, Math.min(240, maxMonths)];
    if (preset === "custom") {
      const s = Math.max(1, (Math.min(customRange[0], maxYears) - 1) * 12 + 1);
      const e = Math.min(maxMonths, Math.max(s, Math.min(customRange[1], maxYears) * 12));
      return [s, e];
    }
    return [1, maxMonths];
  }, [preset, maxMonths, customRange, maxYears]);

  // Amostragem adaptativa para fluidez máxima em gráficos longos
  const timeSeriesData = useMemo(() => {
    const span = endMonth - startMonth + 1;
    const step = span <= 96 ? 1 : span <= 200 ? 3 : 6;
    const months: number[] = [];
    for (let m = startMonth; m <= endMonth; m += step) {
      months.push(m);
    }
    if (months[months.length - 1] !== endMonth) {
      months.push(endMonth);
    }

    return months.map((m) => {
      const point: Record<string, number | string> = {
        month: m,
        label: m % 12 === 0 ? `Ano ${m / 12}` : `Mês ${m}`,
      };
      for (const r of activeResults) {
        const row = r.schedule[m - 1];
        if (tab === "total") {
          const lastKnown = row ?? r.schedule[r.schedule.length - 1];
          point[r.id] = Math.round(lastKnown?.cumulativePaid ?? 0);
        } else if (tab === "installment") {
          point[r.id] = Math.round(row?.installment ?? 0);
        }
      }
      if (selic.enabled) {
        const sRow = selic.schedule[m - 1] ?? selic.schedule[selic.schedule.length - 1];
        if (sRow) {
          if (tab === "total") {
            if (showSelicTotal) point[SELIC_TOTAL_ID] = Math.round(sRow.balance);
            if (showSelicYieldTotal) {
              point[SELIC_YIELD_TOTAL_ID] = Math.round(sRow.cumulativeYield);
            }
          } else if (tab === "installment" && showSelicYieldMonthly) {
            point[SELIC_YIELD_MONTHLY_ID] = Math.round(sRow.monthlyYield);
          }
        }
      }
      return point;
    });
  }, [
    startMonth,
    endMonth,
    activeResults,
    tab,
    selic.enabled,
    selic.schedule,
    showSelicTotal,
    showSelicYieldTotal,
    showSelicYieldMonthly,
  ]);

  const breakdownData = useMemo(() => {
    const rows = activeResults.map((r) => ({
      name: r.shortLabel,
      Principal: Math.round(r.totals.principalPaid),
      "Juros / Taxa Adm": Math.round(r.totals.interestOrAdminPaid),
      "Correção TR / INCC": Math.round(r.totals.correctionPaid),
      "Fundo de Reserva": Math.round(r.totals.reserveFundPaid),
      "Seguros (MIP/DFI/Prest.)": Math.round(r.totals.insuranceMipPaid + r.totals.insuranceDfiPaid),
      "TA + Custos Iniciais": Math.round(r.totals.adminFeePaid + r.initialCosts.total),
      "Rendimentos SELIC": 0,
    }));
    if (showSelicInBreakdown) {
      rows.push({
        name: "SELIC",
        Principal: Math.round(selic.totalContributed),
        "Juros / Taxa Adm": 0,
        "Correção TR / INCC": 0,
        "Fundo de Reserva": 0,
        "Seguros (MIP/DFI/Prest.)": 0,
        "TA + Custos Iniciais": 0,
        "Rendimentos SELIC": Math.round(selic.totalYield),
      });
    }
    return rows;
  }, [activeResults, showSelicInBreakdown, selic.totalContributed, selic.totalYield]);

  const indexChartData = useMemo(
    () => [
      ...TR_HISTORY_2025.map((pt) => ({
        label: pt.label,
        TR: pt.ratePct,
        INCC: null as number | null,
      })),
      ...TR_HISTORY_2026.map((pt) => {
        const incc = INCC_HISTORY_2026.find((i) => i.month === pt.month);
        return {
          label: pt.label,
          TR: pt.ratePct,
          INCC: incc ? incc.ratePct : null,
        };
      }),
    ],
    [],
  );

  const hasVisibleSeries =
    activeResults.length > 0 ||
    showSelicTotal ||
    showSelicYieldTotal ||
    showSelicYieldMonthly ||
    showSelicInBreakdown;

  const gridStroke = darkMode ? "#2A3548" : "#D6DEE8";
  const axisTickColor = darkMode ? "#CBD5E1" : "#334155";

  return (
    <Card className="p-4 sm:p-5 flex flex-col gap-4">
      <SectionHeading
        icon={<BarChart3 className="h-4 w-4" />}
        title="Gráficos Interativos e Comparativo Temporal"
        description="Compare financiamento, consórcio e SELIC (saldo total, rendimentos acumulados e rendimento mensal como parcela)."
        actions={
          <SegmentedControl<ChartTab>
            ariaLabel="Tipo de gráfico"
            value={tab}
            onChange={setTab}
            size="sm"
            options={[
              { value: "total", label: "Valor Total" },
              { value: "installment", label: "Parcela" },
              { value: "breakdown", label: "Composição" },
              { value: "indexes", label: "TR & INCC" },
            ]}
          />
        }
      />

      {/* Seletor de séries (modalidades + SELIC) */}
      {tab !== "indexes" && (
        <div className="flex flex-col gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/50 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--text-secondary)]">
              Modalidades e SELIC visíveis no gráfico
            </span>
            <button
              type="button"
              onClick={onSelectAll}
              className="text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
            >
              Selecionar todas
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {results.map((r) => (
              <Checkbox
                key={r.id}
                label={r.shortLabel}
                subtitle={!r.eligible ? "inelegível" : undefined}
                checked={r.eligible && visibleIds.has(r.id)}
                disabled={!r.eligible}
                colorDot={darkMode ? r.colorDark : r.colorLight}
                onChange={() => onToggleId(r.id)}
              />
            ))}

            {selic.enabled && tab === "total" && (
              <>
                <Checkbox
                  label="SELIC (Saldo Total)"
                  subtitle={selic.deductInstallmentEnabled ? "c/ abat." : undefined}
                  checked={visibleIds.has(SELIC_TOTAL_ID)}
                  colorDot={selicTotalColor}
                  onChange={() => onToggleId(SELIC_TOTAL_ID)}
                />
                <Checkbox
                  label="SELIC (Rendimentos)"
                  subtitle={selic.irApplied ? "líq." : "bruto"}
                  checked={visibleIds.has(SELIC_YIELD_TOTAL_ID)}
                  colorDot={selicYieldColor}
                  onChange={() => onToggleId(SELIC_YIELD_TOTAL_ID)}
                />
              </>
            )}

            {selic.enabled && tab === "installment" && (
              <Checkbox
                label="SELIC (Rend./mês)"
                subtitle="vs parcela"
                checked={visibleIds.has(SELIC_YIELD_MONTHLY_ID)}
                colorDot={selicTotalColor}
                onChange={() => onToggleId(SELIC_YIELD_MONTHLY_ID)}
              />
            )}

            {selic.enabled && tab === "breakdown" && (
              <Checkbox
                label="SELIC (Aportado + Rend.)"
                checked={visibleIds.has(SELIC_TOTAL_ID)}
                colorDot={selicTotalColor}
                onChange={() => onToggleId(SELIC_TOTAL_ID)}
              />
            )}
          </div>
        </div>
      )}

      {/* Recorte de tempo (apenas nos gráficos de série temporal) */}
      {(tab === "total" || tab === "installment") && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 flex-wrap">
            <CalendarRange className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
            <span className="text-xs font-semibold text-[var(--text-secondary)]">Recorte:</span>
            {(
              [
                { value: "1y", label: "1 ano" },
                { value: "5y", label: "5 anos" },
                { value: "10y", label: "10 anos" },
                { value: "20y", label: "20 anos" },
                { value: "all", label: "Tudo" },
                { value: "custom", label: "Custom" },
              ] as Array<{ value: TimePreset; label: string }>
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setPreset(opt.value)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer transition-colors ${
                  preset === opt.value
                    ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--text-inverse)]"
                    : "border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:bg-[var(--surface-muted)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <Badge tone="neutral" className="font-numeric">
            Mês {startMonth} ao {endMonth}
          </Badge>
        </div>
      )}

      {preset === "custom" && (tab === "total" || tab === "installment") && (
        <div className="grid grid-cols-1 gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/40 p-3 sm:grid-cols-2">
          <SliderField
            label="Ano inicial"
            value={Math.min(customRange[0], maxYears)}
            min={1}
            max={maxYears}
            valueLabel={`Ano ${Math.min(customRange[0], maxYears)}`}
            onChange={(val) => setCustomRange([val, Math.max(val, customRange[1])])}
          />
          <SliderField
            label="Ano final"
            value={Math.min(customRange[1], maxYears)}
            min={1}
            max={maxYears}
            valueLabel={`Ano ${Math.min(customRange[1], maxYears)}`}
            onChange={(val) => setCustomRange([Math.min(customRange[0], val), val])}
          />
        </div>
      )}

      {/* Área do gráfico */}
      <div
        className="h-[360px] w-full sm:h-[400px]"
        role="img"
        aria-label="Gráfico comparativo de financiamento imobiliário e SELIC"
      >
        {tab !== "indexes" && !hasVisibleSeries ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-strong)] text-center p-6">
            <LineChartIcon className="h-8 w-8 text-[var(--text-muted)]" />
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Selecione ao menos uma série acima para visualizar o gráfico.
            </p>
          </div>
        ) : tab === "total" || tab === "installment" ? (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={timeSeriesData} margin={{ top: 12, right: 18, left: 6, bottom: 8 }}>
              <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: axisTickColor, fontSize: 11, fontWeight: 600 }}
                tickLine={{ stroke: gridStroke }}
                axisLine={{ stroke: gridStroke }}
                minTickGap={28}
              />
              <YAxis
                tickFormatter={(val: number) => formatBRLCompact(val)}
                tick={{ fill: axisTickColor, fontSize: 11, fontWeight: 600 }}
                tickLine={{ stroke: gridStroke }}
                axisLine={{ stroke: gridStroke }}
                width={74}
              />
              <Tooltip content={<ChartTooltip mode="currency" />} />
              {activeResults.map((r) => (
                <Line
                  key={r.id}
                  type="monotone"
                  dataKey={r.id}
                  name={r.shortLabel}
                  stroke={darkMode ? r.colorDark : r.colorLight}
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 5, strokeWidth: 2, stroke: darkMode ? "#090E1A" : "#FFFFFF" }}
                  isAnimationActive={false}
                />
              ))}
              {showSelicTotal && (
                <Line
                  type="monotone"
                  dataKey={SELIC_TOTAL_ID}
                  name="SELIC (Saldo Total)"
                  stroke={selicTotalColor}
                  strokeWidth={3}
                  strokeDasharray="7 4"
                  dot={false}
                  activeDot={{ r: 5, strokeWidth: 2, stroke: darkMode ? "#090E1A" : "#FFFFFF" }}
                  isAnimationActive={false}
                />
              )}
              {showSelicYieldTotal && (
                <Line
                  type="monotone"
                  dataKey={SELIC_YIELD_TOTAL_ID}
                  name="SELIC (Rendimentos)"
                  stroke={selicYieldColor}
                  strokeWidth={2.6}
                  strokeDasharray="3 3"
                  dot={false}
                  activeDot={{ r: 5, strokeWidth: 2, stroke: darkMode ? "#090E1A" : "#FFFFFF" }}
                  isAnimationActive={false}
                />
              )}
              {showSelicYieldMonthly && (
                <Line
                  type="monotone"
                  dataKey={SELIC_YIELD_MONTHLY_ID}
                  name="SELIC (Rend./mês)"
                  stroke={selicTotalColor}
                  strokeWidth={3}
                  strokeDasharray="7 4"
                  dot={false}
                  activeDot={{ r: 5, strokeWidth: 2, stroke: darkMode ? "#090E1A" : "#FFFFFF" }}
                  isAnimationActive={false}
                />
              )}
              <Brush
                dataKey="label"
                height={24}
                stroke={darkMode ? "#38BDF8" : "#0B4F6C"}
                fill={darkMode ? "#111827" : "#F3F5F8"}
                travellerWidth={10}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : tab === "breakdown" ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={breakdownData} margin={{ top: 12, right: 18, left: 6, bottom: 20 }}>
              <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fill: axisTickColor, fontSize: 11, fontWeight: 600 }}
                axisLine={{ stroke: gridStroke }}
                tickLine={{ stroke: gridStroke }}
                interval={0}
                angle={-15}
                textAnchor="end"
                height={52}
              />
              <YAxis
                tickFormatter={(val: number) => formatBRLCompact(val)}
                tick={{ fill: axisTickColor, fontSize: 11, fontWeight: 600 }}
                axisLine={{ stroke: gridStroke }}
                tickLine={{ stroke: gridStroke }}
                width={74}
              />
              <Tooltip content={<ChartTooltip mode="currency" />} />
              <Bar
                dataKey="Principal"
                stackId="a"
                fill={darkMode ? "#38BDF8" : "#0B4F6C"}
                isAnimationActive={false}
              />
              <Bar
                dataKey="Juros / Taxa Adm"
                stackId="a"
                fill={darkMode ? "#F87171" : "#B91C1C"}
                isAnimationActive={false}
              />
              <Bar
                dataKey="Correção TR / INCC"
                stackId="a"
                fill={darkMode ? "#FBBF24" : "#B45309"}
                isAnimationActive={false}
              />
              <Bar
                dataKey="Fundo de Reserva"
                stackId="a"
                fill={darkMode ? "#A78BFA" : "#6D28D9"}
                isAnimationActive={false}
              />
              <Bar
                dataKey="Seguros (MIP/DFI/Prest.)"
                stackId="a"
                fill={darkMode ? "#34D399" : "#047857"}
                isAnimationActive={false}
              />
              <Bar
                dataKey="TA + Custos Iniciais"
                stackId="a"
                fill={darkMode ? "#94A3B8" : "#475569"}
                isAnimationActive={false}
              />
              <Bar
                dataKey="Rendimentos SELIC"
                stackId="a"
                fill={selicTotalColor}
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={indexChartData} margin={{ top: 12, right: 18, left: 6, bottom: 10 }}>
              <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: axisTickColor, fontSize: 11, fontWeight: 600 }}
                axisLine={{ stroke: gridStroke }}
                tickLine={{ stroke: gridStroke }}
                minTickGap={16}
              />
              <YAxis
                tickFormatter={(val: number) => `${val.toFixed(1).replace(".", ",")}%`}
                tick={{ fill: axisTickColor, fontSize: 11, fontWeight: 600 }}
                axisLine={{ stroke: gridStroke }}
                tickLine={{ stroke: gridStroke }}
                width={56}
              />
              <Tooltip content={<ChartTooltip mode="percent" />} />
              <Bar
                dataKey="TR"
                name="TR mensal (%)"
                fill={darkMode ? "#38BDF8" : "#0B4F6C"}
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              />
              <Bar
                dataKey="INCC"
                name="INCC-M mensal (%)"
                fill={darkMode ? "#FBBF24" : "#B45309"}
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Nota sobre linhas tracejadas da SELIC */}
      {selic.enabled && (tab === "total" || tab === "installment") && (
        <div className="flex items-start gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--accent-success-soft)]/35 px-3 py-2 text-[11px] text-[var(--text-secondary)]">
          <TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-success)]" />
          <p className="leading-relaxed">
            <strong>Linhas tracejadas = SELIC:</strong>{" "}
            {tab === "total"
              ? `compare o patrimônio acumulado (Saldo Total) e apenas os juros compostos (Rendimentos) com o custo acumulado dos financiamentos${
                  selic.deductInstallmentEnabled
                    ? ` — descontando a parcela de ${selic.deductModalityLabel ?? "referência"} do aporte mensal.`
                    : "."
                }`
              : `compare o rendimento mensal da SELIC diretamente contra a parcela mensal de cada financiamento ou consórcio.`}
          </p>
        </div>
      )}

      {tab === "breakdown" && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[var(--border-subtle)] pt-3 text-xs font-medium text-[var(--text-secondary)]">
          {[
            { label: "Principal / Aportado", color: darkMode ? "#38BDF8" : "#0B4F6C" },
            { label: "Juros / Taxa Adm", color: darkMode ? "#F87171" : "#B91C1C" },
            { label: "Correção TR / INCC", color: darkMode ? "#FBBF24" : "#B45309" },
            { label: "Fundo de Reserva", color: darkMode ? "#A78BFA" : "#6D28D9" },
            { label: "Seguros (MIP/DFI/Prest.)", color: darkMode ? "#34D399" : "#047857" },
            { label: "TA + Custos Iniciais", color: darkMode ? "#94A3B8" : "#475569" },
            ...(showSelicInBreakdown
              ? [{ label: "Rendimentos SELIC", color: selicTotalColor }]
              : []),
          ].map((item) => (
            <span key={item.label} className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-sm"
                style={{ backgroundColor: item.color }}
                aria-hidden="true"
              />
              {item.label}
            </span>
          ))}
        </div>
      )}

      {tab === "indexes" && (
        <div className="flex items-start gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/60 p-3 text-xs text-[var(--text-secondary)]">
          <TrendingUp className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
          <p className="leading-relaxed">
            <strong>Série histórica real (base JSON única):</strong> TR mensal de Jan/2025 a
            Dez/2026 (acumulado ~1,97% em 2025 e ~1,95% em 2026) e INCC-M mensal da FGV de Jan/2026
            a Nov/2026 (acumulado 12 meses de ~6,77%).
          </p>
        </div>
      )}
    </Card>
  );
}
