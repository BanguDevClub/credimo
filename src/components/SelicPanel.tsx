import { CalendarRange, PiggyBank, TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Brush,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatBRL, formatBRLCompact, formatMonthsAsYears, formatPct } from "../lib/format.ts";
import type { SelicSimulationResult } from "../types/simulation.ts";
import { SegmentedControl, Select } from "./ui/inputs.tsx";
import { Badge, Card, SectionHeading } from "./ui/primitives.tsx";

type SelicChartMode = "balance" | "monthly";
type SelicRangePreset = "1y" | "5y" | "10y" | "20y" | "all";

interface SelicPanelProps {
  selic: SelicSimulationResult;
  darkMode: boolean;
  lowestFirstInstallment?: number;
  lowestFirstLabel?: string;
}

interface TooltipEntry {
  dataKey?: string;
  name?: string;
  value?: number;
  color?: string;
}

interface SelicTooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string | number;
}

function SelicTooltip({ active, payload, label }: SelicTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="max-w-xs rounded-xl border border-[var(--border-strong)] bg-[var(--surface-elevated)] p-3 shadow-[var(--shadow-popover)]">
      <div className="mb-2 border-b border-[var(--border-subtle)] pb-1.5 text-xs font-bold text-[var(--text-primary)]">
        {label}
      </div>
      <div className="flex flex-col gap-1.5">
        {payload.map((entry) => (
          <div
            key={String(entry.dataKey ?? entry.name)}
            className="flex items-center justify-between gap-4 text-xs"
          >
            <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-black/10"
                style={{ backgroundColor: entry.color }}
              />
              <span className="font-medium">{entry.name}</span>
            </span>
            <span className="font-bold font-numeric text-[var(--text-primary)] whitespace-nowrap">
              {formatBRL(Number(entry.value) || 0)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SelicPanel({
  selic,
  darkMode,
  lowestFirstInstallment,
  lowestFirstLabel,
}: SelicPanelProps) {
  const [chartMode, setChartMode] = useState<SelicChartMode>("balance");
  const [rangePreset, setRangePreset] = useState<SelicRangePreset>("all");
  const [selectedYear, setSelectedYear] = useState<string>("1");

  const maxMonths = selic.schedule.length;
  const endMonth = useMemo(() => {
    if (rangePreset === "1y") return Math.min(12, maxMonths);
    if (rangePreset === "5y") return Math.min(60, maxMonths);
    if (rangePreset === "10y") return Math.min(120, maxMonths);
    if (rangePreset === "20y") return Math.min(240, maxMonths);
    return maxMonths;
  }, [rangePreset, maxMonths]);

  const chartData = useMemo(() => {
    const step = endMonth <= 96 ? 1 : endMonth <= 200 ? 3 : 6;
    const points: Array<{
      label: string;
      Aportado: number;
      Rendimento: number;
      Saldo: number;
      RendimentoMes: number;
    }> = [];
    for (let m = 1; m <= endMonth; m += step) {
      const row = selic.schedule[m - 1];
      if (!row) continue;
      points.push({
        label: m % 12 === 0 ? `Ano ${m / 12}` : `Mês ${m}`,
        Aportado: Math.round(row.cumulativeContributed),
        Rendimento: Math.round(row.cumulativeYield),
        Saldo: Math.round(row.balance),
        RendimentoMes: Math.round(row.monthlyYield),
      });
    }
    const lastRow = selic.schedule[endMonth - 1];
    const lastLabel = endMonth % 12 === 0 ? `Ano ${endMonth / 12}` : `Mês ${endMonth}`;
    if (lastRow && points[points.length - 1]?.label !== lastLabel) {
      points.push({
        label: lastLabel,
        Aportado: Math.round(lastRow.cumulativeContributed),
        Rendimento: Math.round(lastRow.cumulativeYield),
        Saldo: Math.round(lastRow.balance),
        RendimentoMes: Math.round(lastRow.monthlyYield),
      });
    }
    return points;
  }, [selic.schedule, endMonth]);

  const availableYears = useMemo(() => {
    const totalYears = Math.max(1, Math.ceil(selic.termMonths / 12));
    return Array.from({ length: totalYears }, (_, i) => ({
      value: String(i + 1),
      label: `Ano ${i + 1} (meses ${i * 12 + 1}–${Math.min((i + 1) * 12, selic.termMonths)})`,
    }));
  }, [selic.termMonths]);

  const yearRows = useMemo(() => {
    const y = Number(selectedYear);
    const validYear = Number.isFinite(y) && y >= 1 ? y : 1;
    const filtered = selic.schedule.filter((row) => row.year === validYear);
    return filtered.length > 0 ? filtered : selic.schedule.slice(0, 12);
  }, [selic.schedule, selectedYear]);

  const periodEndRow = selic.schedule[endMonth - 1];
  const gridStroke = darkMode ? "#2A3548" : "#D6DEE8";
  const axisTickColor = darkMode ? "#CBD5E1" : "#334155";
  const colorContributed = darkMode ? "#38BDF8" : "#0B4F6C";
  const colorYield = darkMode ? "#34D399" : "#047857";

  const coversPct =
    lowestFirstInstallment && lowestFirstInstallment > 0
      ? (selic.lastMonthYield / lowestFirstInstallment) * 100
      : 0;

  return (
    <Card className="p-4 sm:p-5 flex flex-col gap-4">
      <SectionHeading
        icon={<PiggyBank className="h-4 w-4" />}
        title="Aporte e Rendimento na Taxa SELIC"
        description={`Simulação em ${formatMonthsAsYears(selic.termMonths)} a ${formatPct(selic.annualRate)} a.a. (${formatPct(selic.effectiveMonthlyRate, 3)} a.m.) · ${selic.irLabel}.`}
        actions={
          <SegmentedControl<SelicChartMode>
            ariaLabel="Modo do gráfico SELIC"
            value={chartMode}
            onChange={setChartMode}
            size="sm"
            options={[
              { value: "balance", label: "Acumulado" },
              { value: "monthly", label: "Rendimento / Mês" },
            ]}
          />
        }
      />

      {/* Resumo executivo: total, no 1º mês, média/mês e último mês */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/50 p-3.5">
          <div className="text-[11px] font-semibold text-[var(--text-muted)]">
            Rendimento total ({selic.irApplied ? "líquido" : "bruto"})
          </div>
          <div className="mt-1 text-lg font-extrabold font-numeric text-[var(--accent-success)]">
            {formatBRL(selic.totalYield)}
          </div>
          <div className="mt-0.5 text-[11px] text-[var(--text-muted)] font-numeric">
            {selic.irApplied ? `IR est.: ${formatBRL(selic.totalIr)}` : `Bruto (sem IR)`}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/50 p-3.5">
          <div className="text-[11px] font-semibold text-[var(--text-muted)]">
            Rendimento no 1º mês
          </div>
          <div className="mt-1 text-lg font-extrabold font-numeric text-[var(--text-primary)]">
            {formatBRL(selic.firstMonthYield)}
          </div>
          <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            Sobre inicial de{" "}
            <span className="font-numeric font-semibold">{formatBRL(selic.initialAmount)}</span>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/50 p-3.5">
          <div className="text-[11px] font-semibold text-[var(--text-muted)]">
            Rendimento médio / mês
          </div>
          <div className="mt-1 text-lg font-extrabold font-numeric text-[var(--accent-primary)]">
            {formatBRL(selic.avgMonthlyYield)}
          </div>
          <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            Último mês:{" "}
            <span className="font-numeric font-semibold text-[var(--accent-success)]">
              {formatBRL(selic.lastMonthYield)}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/50 p-3.5">
          <div className="text-[11px] font-semibold text-[var(--text-muted)]">
            Saldo final ({selic.irApplied ? "líquido" : "bruto"})
          </div>
          <div className="mt-1 text-lg font-extrabold font-numeric text-[var(--text-primary)]">
            {formatBRL(selic.finalBalance)}
          </div>
          <div className="mt-0.5 text-[11px] text-[var(--text-muted)] font-numeric">
            Aportado: {formatBRL(selic.totalContributed)}
          </div>
        </div>
      </div>

      {/* Aviso de abatimento da parcela na SELIC */}
      {selic.deductInstallmentEnabled && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent-warning)]/40 bg-[var(--accent-warning-soft)]/50 px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
          <span>
            <strong className="text-[var(--text-primary)]">
              Abatimento ativo ({selic.deductModalityLabel}):
            </strong>{" "}
            total de parcelas consideradas{" "}
            <strong className="font-numeric text-[var(--text-primary)]">
              {formatBRL(selic.totalDeducted)}
            </strong>
            {selic.totalWithdrawn > 0 && (
              <>
                {" "}
                · saque acumulado do saldo:{" "}
                <strong className="font-numeric text-[var(--accent-danger)]">
                  {formatBRL(selic.totalWithdrawn)}
                </strong>
              </>
            )}
            .
          </span>
          <Badge tone="warning">
            {selic.allowWithdrawal ? "Saque permitido" : "Aporte mín. R$ 0"}
          </Badge>
        </div>
      )}

      {/* Comparação rápida com a menor 1ª parcela */}
      {lowestFirstInstallment && lowestFirstInstallment > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--accent-primary-soft)]/50 px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <TrendingUp className="h-4 w-4 text-[var(--accent-primary)] shrink-0" />
            <span>
              No último mês do prazo, só o rendimento mensal (
              <strong className="font-numeric text-[var(--text-primary)]">
                {formatBRL(selic.lastMonthYield)}
              </strong>
              ) equivale a{" "}
              <strong className="font-numeric text-[var(--accent-primary)]">
                {coversPct.toFixed(0)}%
              </strong>{" "}
              da menor 1ª parcela ({lowestFirstLabel}:{" "}
              <strong className="font-numeric text-[var(--text-primary)]">
                {formatBRL(lowestFirstInstallment)}
              </strong>
              ).
            </span>
          </span>
          {coversPct >= 100 && <Badge tone="success">Cobre a parcela</Badge>}
        </div>
      )}

      {/* Recorte temporal */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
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
            ] as Array<{ value: SelicRangePreset; label: string }>
          ).map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setRangePreset(opt.value)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer transition-colors ${
                rangePreset === opt.value
                  ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--text-inverse)]"
                  : "border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:bg-[var(--surface-muted)]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        {periodEndRow && (
          <Badge tone="neutral" className="font-numeric">
            Até mês {endMonth}: +{formatBRLCompact(periodEndRow.cumulativeYield)} de rendimento
          </Badge>
        )}
      </div>

      {/* Gráfico SELIC */}
      <div
        className="h-[300px] w-full sm:h-[340px]"
        role="img"
        aria-label="Gráfico de evolução do aporte na taxa SELIC"
      >
        <ResponsiveContainer width="100%" height="100%">
          {chartMode === "balance" ? (
            <AreaChart data={chartData} margin={{ top: 10, right: 16, left: 6, bottom: 8 }}>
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
              <Tooltip content={<SelicTooltip />} />
              <Area
                type="monotone"
                dataKey="Aportado"
                name="Total aportado"
                stackId="selic"
                stroke={colorContributed}
                fill={colorContributed}
                fillOpacity={darkMode ? 0.35 : 0.25}
                strokeWidth={2}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="Rendimento"
                name={`Rendimento (${selic.irApplied ? "líquido" : "bruto"})`}
                stackId="selic"
                stroke={colorYield}
                fill={colorYield}
                fillOpacity={darkMode ? 0.45 : 0.3}
                strokeWidth={2}
                isAnimationActive={false}
              />
              <Brush
                dataKey="label"
                height={22}
                stroke={colorYield}
                fill={darkMode ? "#111827" : "#F3F5F8"}
                travellerWidth={10}
              />
            </AreaChart>
          ) : (
            <BarChart data={chartData} margin={{ top: 10, right: 16, left: 6, bottom: 8 }}>
              <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: axisTickColor, fontSize: 11, fontWeight: 600 }}
                tickLine={{ stroke: gridStroke }}
                axisLine={{ stroke: gridStroke }}
                minTickGap={24}
              />
              <YAxis
                tickFormatter={(val: number) => formatBRLCompact(val)}
                tick={{ fill: axisTickColor, fontSize: 11, fontWeight: 600 }}
                tickLine={{ stroke: gridStroke }}
                axisLine={{ stroke: gridStroke }}
                width={74}
              />
              <Tooltip content={<SelicTooltip />} />
              <Bar
                dataKey="RendimentoMes"
                name={`Rendimento no mês (${selic.irApplied ? "líquido" : "bruto"})`}
                fill={colorYield}
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              />
              <Brush
                dataKey="label"
                height={22}
                stroke={colorYield}
                fill={darkMode ? "#111827" : "#F3F5F8"}
                travellerWidth={10}
              />
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>

      {/* Tabela mês a mês da SELIC */}
      <div className="flex flex-col gap-3 border-t border-[var(--border-subtle)] pt-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
              Rendimento mês a mês na SELIC
            </h3>
            <p className="text-[11px] text-[var(--text-muted)]">
              Taxa efetiva mensal composta:{" "}
              <strong className="font-numeric text-[var(--text-secondary)]">
                {formatPct(selic.effectiveMonthlyRate, 4)} a.m.
              </strong>{" "}
              (sobre o saldo bruto, sem come-cotas)
              {selic.irApplied && (
                <>
                  {" "}
                  · IR de{" "}
                  <strong className="font-numeric text-[var(--text-secondary)]">
                    {formatPct(selic.irRate, 1)}
                  </strong>{" "}
                  descontado apenas no saldo líquido exibido
                </>
              )}
              .
            </p>
          </div>
          <div className="w-full sm:w-64">
            <Select
              label="Ano do extrato"
              value={
                availableYears.some((y) => y.value === selectedYear)
                  ? selectedYear
                  : (availableYears[0]?.value ?? "1")
              }
              options={availableYears}
              onChange={setSelectedYear}
            />
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead className="bg-[var(--surface-muted)] text-[var(--text-secondary)]">
              <tr>
                <th className="px-3 py-2.5 font-bold">Mês</th>
                <th className="px-3 py-2.5 font-bold text-right">Saldo Inicial</th>
                <th className="px-3 py-2.5 font-bold text-right">
                  {selic.deductInstallmentEnabled ? "Aporte Líq." : "Aporte do Mês"}
                </th>
                {selic.deductInstallmentEnabled && (
                  <th className="px-3 py-2.5 font-bold text-right">Parcela Abat.</th>
                )}
                <th className="px-3 py-2.5 font-bold text-right">
                  Rende no Mês (Bruto)
                  <div className="text-[10px] font-medium text-[var(--text-muted)] font-numeric">
                    {formatPct(selic.effectiveMonthlyRate, 3)} a.m.
                  </div>
                </th>
                <th className="px-3 py-2.5 font-bold text-right">
                  Rende no Mês ({selic.irApplied ? "Líquido" : "Bruto"})
                  {selic.irApplied && (
                    <div className="text-[10px] font-medium text-[var(--text-muted)] font-numeric">
                      −{formatPct(selic.irRate, 1)} IR
                    </div>
                  )}
                </th>
                <th className="px-3 py-2.5 font-bold text-right">Rendimento Acum.</th>
                <th className="px-3 py-2.5 font-bold text-right">Saldo Final</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] font-numeric">
              {yearRows.map((row) => (
                <tr key={row.month} className="hover:bg-[var(--surface-muted)]/45">
                  <td className="px-3 py-2 font-bold text-[var(--text-primary)]">{row.month}</td>
                  <td className="px-3 py-2 text-right text-[var(--text-secondary)]">
                    {formatBRL(row.openingBalance)}
                  </td>
                  <td className="px-3 py-2 text-right text-[var(--text-secondary)]">
                    <div>{formatBRL(row.contribution)}</div>
                    {selic.deductInstallmentEnabled && row.plannedContribution > 0 && (
                      <div className="text-[10px] font-medium text-[var(--text-muted)]">
                        de {formatBRL(row.plannedContribution)}
                      </div>
                    )}
                    {row.withdrawal > 0 && (
                      <div className="text-[10px] font-bold text-[var(--accent-danger)]">
                        −{formatBRL(row.withdrawal)} saque
                      </div>
                    )}
                  </td>
                  {selic.deductInstallmentEnabled && (
                    <td className="px-3 py-2 text-right text-[var(--accent-warning)] font-semibold">
                      <div>−{formatBRL(row.deductedInstallment)}</div>
                      {row.deductedInstallment > row.plannedContribution &&
                        row.withdrawal === 0 && (
                          <div className="text-[10px] font-medium text-[var(--text-muted)]">
                            zerou aporte
                          </div>
                        )}
                    </td>
                  )}
                  <td className="px-3 py-2 text-right text-[var(--text-secondary)]">
                    {formatBRL(row.grossMonthlyYield)}
                  </td>
                  <td className="px-3 py-2 text-right font-bold text-[var(--accent-success)]">
                    +{formatBRL(row.monthlyYield)}
                  </td>
                  <td className="px-3 py-2 text-right text-[var(--accent-primary)] font-semibold">
                    +{formatBRL(row.cumulativeYield)}
                  </td>
                  <td className="px-3 py-2 text-right font-bold text-[var(--text-primary)]">
                    {formatBRL(row.balance)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Card>
  );
}
