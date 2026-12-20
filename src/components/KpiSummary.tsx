import {
  ArrowDownRight,
  Award,
  Landmark,
  PiggyBank,
  ShieldCheck,
  TrendingDown,
} from "lucide-react";
import { formatBRL, formatBRLCompact, formatPct } from "../lib/format.ts";
import type { SelicSimulationResult, SimulationResult } from "../types/simulation.ts";
import { Badge, Card } from "./ui/primitives.tsx";

interface KpiSummaryProps {
  results: SimulationResult[];
  selic?: SelicSimulationResult;
  familyIncome: number;
  propertyValue: number;
  sfhCeiling: number;
  includeDownPayment: boolean;
}

export function KpiSummary({
  results,
  selic,
  familyIncome,
  propertyValue,
  sfhCeiling,
  includeDownPayment,
}: KpiSummaryProps) {
  const eligible = results.filter((r) => r.eligible);
  const byTotal = [...eligible].sort((a, b) => a.totals.grandTotal - b.totals.grandTotal);
  const byFirst = [...eligible].sort((a, b) => a.firstInstallment - b.firstInstallment);

  const cheapest = byTotal[0];
  const mostExpensive = byTotal[byTotal.length - 1];
  const lowestFirst = byFirst[0];
  const savings =
    cheapest && mostExpensive
      ? Math.max(0, mostExpensive.totals.grandTotal - cheapest.totals.grandTotal)
      : 0;

  const isSfh = propertyValue <= sfhCeiling;
  const mcmv = results.find((r) => r.id === "mcmv");

  return (
    <section aria-label="Resumo da simulação" className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text-muted)]">
              Menor custo total
            </span>
            <Award className="h-4 w-4 text-[var(--accent-success)]" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xl font-extrabold font-numeric text-[var(--text-primary)] tracking-tight">
              {cheapest ? formatBRL(cheapest.totals.grandTotal) : "—"}
            </div>
            <div className="mt-1 flex items-center gap-1.5 flex-wrap">
              <Badge tone="success">{cheapest?.shortLabel ?? "Sem opção"}</Badge>
              <span className="text-[11px] font-medium text-[var(--text-muted)]">
                {includeDownPayment ? "c/ entrada e taxas" : "só parcelas"}
              </span>
            </div>
          </div>
        </Card>

        <Card className="p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text-muted)]">Menor 1ª parcela</span>
            <ArrowDownRight className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xl font-extrabold font-numeric text-[var(--text-primary)] tracking-tight">
              {lowestFirst ? formatBRL(lowestFirst.firstInstallment) : "—"}
            </div>
            <div className="mt-1 flex items-center gap-1.5 flex-wrap">
              <Badge tone="primary">{lowestFirst?.shortLabel ?? "—"}</Badge>
              {lowestFirst && familyIncome > 0 && (
                <span
                  className={`text-[11px] font-semibold font-numeric ${
                    lowestFirst.incomeCommitmentPct > 30
                      ? "text-[var(--accent-danger)]"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  {formatPct(lowestFirst.incomeCommitmentPct / 100, 1)} da renda
                </span>
              )}
            </div>
          </div>
        </Card>

        <Card className="p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text-muted)]">
              Economia vs maior custo
            </span>
            <TrendingDown className="h-4 w-4 text-[var(--accent-success)]" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xl font-extrabold font-numeric text-[var(--accent-success)] tracking-tight">
              {formatBRLCompact(savings)}
            </div>
            <p className="mt-1 text-[11px] font-medium text-[var(--text-muted)] leading-snug">
              {cheapest && mostExpensive
                ? `${cheapest.shortLabel} vs ${mostExpensive.shortLabel}`
                : "Compare as modalidades"}
            </p>
          </div>
        </Card>

        <Card className="p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text-muted)]">Enquadramento</span>
            {isSfh ? (
              <ShieldCheck className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            ) : (
              <Landmark className="h-4 w-4 text-[var(--accent-warning)]" aria-hidden="true" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <Badge tone={isSfh ? "primary" : "warning"}>
                {isSfh ? "SFH (FGTS ok)" : "SFI (sem FGTS)"}
              </Badge>
              <Badge tone={mcmv?.eligible ? "success" : "neutral"}>
                {mcmv?.eligible ? mcmv.shortLabel : "Fora do MCMV"}
              </Badge>
            </div>
            <p className="mt-1.5 text-[11px] font-medium text-[var(--text-muted)] leading-snug">
              {eligible.length} de {results.length} modalidades elegíveis para seu perfil.
            </p>
          </div>
        </Card>
      </div>

      {selic?.enabled && (
        <Card className="px-4 py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-[var(--accent-success)]/35 bg-[var(--accent-success-soft)]/35">
          <div className="flex items-center gap-2.5">
            <PiggyBank
              className="h-4 w-4 shrink-0 text-[var(--accent-success)]"
              aria-hidden="true"
            />
            <div className="text-xs text-[var(--text-secondary)]">
              <span className="font-bold text-[var(--text-primary)]">
                Aporte SELIC ({formatPct(selic.annualRate)} a.a.
                {selic.irApplied ? " líq." : " bruto"}
                {selic.deductInstallmentEnabled ? ` · abat. ${selic.deductModalityLabel}` : ""}):
              </span>{" "}
              rende{" "}
              <strong className="font-numeric text-[var(--accent-success)]">
                {formatBRL(selic.totalYield)}
              </strong>{" "}
              no total ·{" "}
              <strong className="font-numeric text-[var(--text-primary)]">
                {formatBRL(selic.avgMonthlyYield)}/mês
              </strong>{" "}
              na média ({formatBRL(selic.firstMonthYield)} no 1º mês →{" "}
              {formatBRL(selic.lastMonthYield)} no último)
            </div>
          </div>
          <Badge tone="success" className="font-numeric self-start sm:self-center">
            Saldo: {formatBRL(selic.finalBalance)}
          </Badge>
        </Card>
      )}
    </section>
  );
}
