import { AlertTriangle, ArrowUpDown, CalendarDays, Table2 } from "lucide-react";
import { useMemo, useState } from "react";
import { formatBRL, formatMonthsAsYears, formatPct } from "../lib/format.ts";
import type { SimulationResult } from "../types/simulation.ts";
import { Select } from "./ui/inputs.tsx";
import { Badge, Card, SectionHeading } from "./ui/primitives.tsx";

type SortKey = "grandTotal" | "firstInstallment" | "cet" | "interestOrAdmin" | "rate";

interface ComparisonTableProps {
  results: SimulationResult[];
  darkMode: boolean;
  includeDownPayment: boolean;
}

export function ComparisonTable({ results, darkMode, includeDownPayment }: ComparisonTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>("grandTotal");
  const [sortAsc, setSortAsc] = useState(true);

  const eligible = useMemo(() => results.filter((r) => r.eligible), [results]);
  const ineligible = useMemo(() => results.filter((r) => !r.eligible), [results]);

  const sortedEligible = useMemo(() => {
    const copy = [...eligible];
    copy.sort((a, b) => {
      let va = 0;
      let vb = 0;
      if (sortKey === "grandTotal") {
        va = a.totals.grandTotal;
        vb = b.totals.grandTotal;
      } else if (sortKey === "firstInstallment") {
        va = a.firstInstallment;
        vb = b.firstInstallment;
      } else if (sortKey === "cet") {
        va = a.cetAnnualApprox;
        vb = b.cetAnnualApprox;
      } else if (sortKey === "interestOrAdmin") {
        va = a.totals.interestOrAdminPaid;
        vb = b.totals.interestOrAdminPaid;
      } else {
        va = a.nominalRateAnnual;
        vb = b.nominalRateAnnual;
      }
      return sortAsc ? va - vb : vb - va;
    });
    return copy;
  }, [eligible, sortKey, sortAsc]);

  const handleSort = (key: SortKey) => {
    if (key === sortKey) {
      setSortAsc((a) => !a);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  // Cronograma detalhado
  const [selectedScheduleId, setSelectedScheduleId] = useState<string>(eligible[0]?.id ?? "");
  const [selectedYear, setSelectedYear] = useState<string>("1");

  const activeScheduleModel = eligible.find((r) => r.id === selectedScheduleId) ?? eligible[0];

  const availableYears = useMemo(() => {
    if (!activeScheduleModel) return [];
    const totalYears = Math.ceil(activeScheduleModel.effectiveTermMonths / 12);
    return Array.from({ length: totalYears }, (_, i) => ({
      value: String(i + 1),
      label: `Ano ${i + 1} (meses ${i * 12 + 1}–${Math.min(
        (i + 1) * 12,
        activeScheduleModel.effectiveTermMonths,
      )})`,
    }));
  }, [activeScheduleModel]);

  const yearRows = useMemo(() => {
    if (!activeScheduleModel) return [];
    const y = Number(selectedYear);
    const validYear = Number.isFinite(y) && y >= 1 ? y : 1;
    const filtered = activeScheduleModel.schedule.filter((r) => r.year === validYear);
    return filtered.length > 0 ? filtered : activeScheduleModel.schedule.slice(0, 12);
  }, [activeScheduleModel, selectedYear]);

  const cheapestId = useMemo(
    () =>
      eligible.reduce<SimulationResult | null>(
        (best, cur) => (!best || cur.totals.grandTotal < best.totals.grandTotal ? cur : best),
        null,
      )?.id,
    [eligible],
  );

  return (
    <div className="flex flex-col gap-5">
      <Card className="p-4 sm:p-5 flex flex-col gap-4">
        <SectionHeading
          icon={<Table2 className="h-4 w-4" />}
          title="Comparativo Detalhado por Modalidade"
          description={
            includeDownPayment
              ? "Valores totais incluem entrada, ITBI, avaliação e registro (ou escritura no consórcio)."
              : "Valores totais exibem somente o somatório das parcelas e amortizações extras."
          }
        />

        <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
          <table className="w-full min-w-[920px] border-collapse text-left text-xs">
            <thead className="bg-[var(--surface-muted)] text-[var(--text-secondary)]">
              <tr>
                <th className="px-3 py-3 font-bold">Modalidade</th>
                <th className="px-3 py-3 font-bold">
                  <button
                    type="button"
                    onClick={() => handleSort("rate")}
                    className="inline-flex items-center gap-1 cursor-pointer hover:text-[var(--text-primary)]"
                  >
                    Taxa <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 font-bold text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("firstInstallment")}
                    className="inline-flex items-center gap-1 cursor-pointer hover:text-[var(--text-primary)]"
                  >
                    1ª Parcela <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 font-bold text-right">Última Parcela</th>
                <th className="px-3 py-3 font-bold text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("interestOrAdmin")}
                    className="inline-flex items-center gap-1 cursor-pointer hover:text-[var(--text-primary)]"
                  >
                    Juros / Adm <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 font-bold text-right">TR / INCC</th>
                <th className="px-3 py-3 font-bold text-right">Seguros + TA</th>
                <th className="px-3 py-3 font-bold text-right">Custos Iniciais</th>
                <th className="px-3 py-3 font-bold text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("cet")}
                    className="inline-flex items-center gap-1 cursor-pointer hover:text-[var(--text-primary)]"
                  >
                    CET aprox. <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 font-bold text-right">
                  <button
                    type="button"
                    onClick={() => handleSort("grandTotal")}
                    className="inline-flex items-center gap-1 cursor-pointer hover:text-[var(--text-primary)]"
                  >
                    Total Pago <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {sortedEligible.map((r) => {
                const isBest = r.id === cheapestId;
                return (
                  <tr
                    key={r.id}
                    className={`transition-colors hover:bg-[var(--surface-muted)]/50 ${
                      isBest ? "bg-[var(--accent-success-soft)]/35" : ""
                    }`}
                  >
                    <td className="px-3 py-3">
                      <div className="flex items-start gap-2">
                        <span
                          className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-black/15"
                          style={{ backgroundColor: darkMode ? r.colorDark : r.colorLight }}
                          aria-hidden="true"
                        />
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-[var(--text-primary)]">{r.label}</span>
                            {isBest && <Badge tone="success">Menor total</Badge>}
                            {r.subsidyAmount > 0 && (
                              <Badge tone="primary">Subsídio {formatBRL(r.subsidyAmount)}</Badge>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                            {formatMonthsAsYears(r.effectiveTermMonths)} · Entrada:{" "}
                            <span className="font-numeric">{formatBRL(r.adjustedDownPayment)}</span>
                            {r.incomeCommitmentPct > 30 && (
                              <span className="ml-1.5 inline-flex items-center gap-0.5 font-semibold text-[var(--accent-danger)]">
                                <AlertTriangle className="h-3 w-3" />
                                {r.incomeCommitmentPct.toFixed(0)}% renda
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 font-numeric font-semibold text-[var(--text-secondary)] whitespace-nowrap">
                      {r.rateLabel}
                    </td>
                    <td className="px-3 py-3 text-right font-numeric font-bold text-[var(--text-primary)] whitespace-nowrap">
                      {formatBRL(r.firstInstallment)}
                    </td>
                    <td className="px-3 py-3 text-right font-numeric text-[var(--text-secondary)] whitespace-nowrap">
                      {formatBRL(r.lastInstallment)}
                    </td>
                    <td className="px-3 py-3 text-right font-numeric text-[var(--text-secondary)] whitespace-nowrap">
                      {formatBRL(r.totals.interestOrAdminPaid)}
                    </td>
                    <td className="px-3 py-3 text-right font-numeric text-[var(--text-secondary)] whitespace-nowrap">
                      {formatBRL(r.totals.correctionPaid)}
                    </td>
                    <td className="px-3 py-3 text-right font-numeric text-[var(--text-secondary)] whitespace-nowrap">
                      {formatBRL(
                        r.totals.insuranceMipPaid +
                          r.totals.insuranceDfiPaid +
                          r.totals.adminFeePaid,
                      )}
                    </td>
                    <td className="px-3 py-3 text-right font-numeric text-[var(--text-secondary)] whitespace-nowrap">
                      {formatBRL(r.initialCosts.total)}
                    </td>
                    <td className="px-3 py-3 text-right font-numeric font-semibold text-[var(--text-secondary)] whitespace-nowrap">
                      {formatPct(r.cetAnnualApprox)}
                    </td>
                    <td className="px-3 py-3 text-right font-numeric font-extrabold text-[var(--text-primary)] whitespace-nowrap">
                      {formatBRL(r.totals.grandTotal)}
                    </td>
                  </tr>
                );
              })}

              {ineligible.map((r) => (
                <tr key={r.id} className="bg-[var(--surface-muted)]/30 opacity-80">
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--border-strong)]" />
                      <span className="font-semibold text-[var(--text-secondary)]">{r.label}</span>
                      <Badge tone="danger">Inelegível</Badge>
                    </div>
                  </td>
                  <td
                    colSpan={9}
                    className="px-3 py-2.5 text-[11px] font-medium text-[var(--text-muted)]"
                  >
                    {r.ineligibilityReason}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Alertas relevantes */}
        {eligible.some((r) => r.warnings.length > 0) && (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-muted)]/45 p-3 text-xs text-[var(--text-secondary)]">
            <div className="mb-1.5 flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
              <AlertTriangle className="h-3.5 w-3.5 text-[var(--accent-warning)]" />
              Observações e regras aplicadas automaticamente
            </div>
            <ul className="space-y-1 pl-5 list-disc">
              {eligible
                .filter((r) => r.warnings.length > 0)
                .slice(0, 6)
                .map((r) => (
                  <li key={r.id}>
                    <strong className="text-[var(--text-primary)]">{r.shortLabel}:</strong>{" "}
                    {r.warnings[0]}
                  </li>
                ))}
            </ul>
          </div>
        )}
      </Card>

      {/* Inspetor de Cronograma Mês a Mês */}
      {activeScheduleModel && (
        <Card className="p-4 sm:p-5 flex flex-col gap-4">
          <SectionHeading
            icon={<CalendarDays className="h-4 w-4" />}
            title="Evolução Mensal (Cronograma Detalhado)"
            description="Inspecione mês a mês a amortização, juros, correção TR/INCC, seguros MIP/DFI, tarifa mensal e saldo devedor."
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Modalidade"
              value={activeScheduleModel.id}
              options={eligible.map((r) => ({
                value: r.id,
                label: r.label,
                description: r.rateLabel,
              }))}
              onChange={(val) => {
                setSelectedScheduleId(val);
                setSelectedYear("1");
              }}
            />
            <Select
              label="Recorte por ano"
              value={
                availableYears.some((y) => y.value === selectedYear)
                  ? selectedYear
                  : (availableYears[0]?.value ?? "1")
              }
              options={availableYears}
              onChange={setSelectedYear}
            />
          </div>

          <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead className="bg-[var(--surface-muted)] text-[var(--text-secondary)]">
                <tr>
                  <th className="px-3 py-2.5 font-bold">Mês</th>
                  <th className="px-3 py-2.5 font-bold text-right">Saldo Inicial</th>
                  <th className="px-3 py-2.5 font-bold text-right">Correção</th>
                  <th className="px-3 py-2.5 font-bold text-right">Amortização</th>
                  <th className="px-3 py-2.5 font-bold text-right">
                    {activeScheduleModel.category === "consortium" ? "Taxa Adm" : "Juros"}
                  </th>
                  <th className="px-3 py-2.5 font-bold text-right">MIP / Prest.</th>
                  <th className="px-3 py-2.5 font-bold text-right">DFI + TA</th>
                  <th className="px-3 py-2.5 font-bold text-right">Parcela</th>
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
                    <td className="px-3 py-2 text-right text-[var(--accent-warning)] font-semibold">
                      {formatBRL(row.correction)}
                    </td>
                    <td className="px-3 py-2 text-right text-[var(--text-primary)]">
                      {formatBRL(row.amortization)}
                      {row.extraAmortization > 0 && (
                        <div className="text-[10px] font-bold text-[var(--accent-success)]">
                          +{formatBRL(row.extraAmortization)}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right text-[var(--text-secondary)]">
                      {formatBRL(row.interestOrFee)}
                      {row.reserveFund > 0 && (
                        <div className="text-[10px] text-[var(--text-muted)]">
                          FR: {formatBRL(row.reserveFund)}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right text-[var(--text-secondary)]">
                      {formatBRL(row.insuranceMip)}
                    </td>
                    <td className="px-3 py-2 text-right text-[var(--text-secondary)]">
                      {formatBRL(row.insuranceDfi + row.adminFee)}
                    </td>
                    <td className="px-3 py-2 text-right font-bold text-[var(--text-primary)]">
                      {formatBRL(row.installment)}
                    </td>
                    <td className="px-3 py-2 text-right text-[var(--text-secondary)]">
                      {formatBRL(row.closingBalance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
