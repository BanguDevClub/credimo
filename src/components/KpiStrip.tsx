import { ArrowDownRight, Scale, Sparkles, TrendingUp } from "lucide-react";
import { formatBRL, formatMonthsAsYears, formatPercent } from "../engine/format";
import type { ModalityResult, SelicResult } from "../types/simulation";

interface KpiStripProps {
  visibleModalities: readonly ModalityResult[];
  selicResult: SelicResult;
  crossoverMonth: number | null;
  referenceModality: ModalityResult | undefined;
  showDownPaymentInTotal: boolean;
}

export function KpiStrip({
  visibleModalities,
  selicResult,
  crossoverMonth,
  referenceModality,
  showDownPaymentInTotal,
}: KpiStripProps) {
  const getTotal = (m: ModalityResult) =>
    m.totalPaid + (showDownPaymentInTotal ? m.downPaymentAmount : 0);

  const cheapestTotal = visibleModalities.reduce<ModalityResult | undefined>(
    (best, cur) => (!best || getTotal(cur) < getTotal(best) ? cur : best),
    undefined,
  );
  const highestTotal = visibleModalities.reduce<ModalityResult | undefined>(
    (worst, cur) => (!worst || getTotal(cur) > getTotal(worst) ? cur : worst),
    undefined,
  );
  const lowestFirst = visibleModalities.reduce<ModalityResult | undefined>(
    (best, cur) => (!best || cur.firstInstallment < best.firstInstallment ? cur : best),
    undefined,
  );

  const maxSpread =
    cheapestTotal && highestTotal ? getTotal(highestTotal) - getTotal(cheapestTotal) : 0;

  return (
    <section className="kpi-grid" aria-label="Indicadores resumidos da simulação">
      <div className="card kpi-card">
        <div className="kpi-label">
          <span>Menor Custo Total</span>
          <ArrowDownRight size={14} style={{ color: "var(--accent)" }} />
        </div>
        <div className="kpi-value">{cheapestTotal ? formatBRL(getTotal(cheapestTotal)) : "—"}</div>
        <div className="kpi-meta">
          {cheapestTotal
            ? `${cheapestTotal.preset.shortName} · ${formatMonthsAsYears(cheapestTotal.effectiveTermMonths)}`
            : "Ative uma modalidade"}
        </div>
      </div>

      <div className="card kpi-card">
        <div className="kpi-label">
          <span>Menor 1ª Parcela</span>
          <Scale size={14} style={{ color: "var(--accent)" }} />
        </div>
        <div className="kpi-value">
          {lowestFirst ? formatBRL(lowestFirst.firstInstallment) : "—"}
        </div>
        <div className="kpi-meta">
          {lowestFirst
            ? `${lowestFirst.preset.shortName} · ${formatPercent(lowestFirst.incomeCommitmentFirstPercent, 1)} da renda`
            : "Ative uma modalidade"}
        </div>
      </div>

      <div className="card kpi-card is-selic">
        <div className="kpi-label">
          <span>Rendimento Líquido SELIC</span>
          <TrendingUp size={14} style={{ color: "var(--selic)" }} />
        </div>
        <div className="kpi-value" style={{ color: "var(--selic)" }}>
          {formatBRL(selicResult.finalNetYield)}
        </div>
        <div className="kpi-meta">
          Últ. mês: <strong>{formatBRL(selicResult.finalNetMonthlyYield)}</strong> · Invest.:{" "}
          {formatBRL(selicResult.initialDeposit)}
        </div>
      </div>

      <div className="card kpi-card">
        <div className="kpi-label">
          <span>
            {selicResult.payInstallmentFromYield
              ? selicResult.allowPrincipalDrawdown
                ? "Pago c/ SELIC (Rend.+Princ.)"
                : "Pago c/ Rendimento SELIC"
              : crossoverMonth
                ? "Cruzamento SELIC ≥ Parcela"
                : "Economia Máx. Entre Linhas"}
          </span>
          <Sparkles size={14} style={{ color: "var(--accent)" }} />
        </div>
        <div className="kpi-value">
          {selicResult.payInstallmentFromYield
            ? formatBRL(selicResult.finalYieldUsedForInstallments)
            : crossoverMonth
              ? `Mês ${crossoverMonth}`
              : formatBRL(maxSpread)}
        </div>
        <div className="kpi-meta">
          {selicResult.payInstallmentFromYield
            ? selicResult.depletionMonth !== null
              ? `Esgota no mês ${selicResult.depletionMonth} · Bolso: ${formatBRL(selicResult.finalOutOfPocketPaid)}`
              : `${selicResult.monthsFullyCoveredByYield}/${selicResult.rows.length}m 100% cobertos · Bolso: ${formatBRL(selicResult.finalOutOfPocketPaid)}`
            : crossoverMonth && referenceModality
              ? `${formatMonthsAsYears(crossoverMonth)} (vs. ${referenceModality.preset.shortName})`
              : cheapestTotal && highestTotal && cheapestTotal.preset.id !== highestTotal.preset.id
                ? `${cheapestTotal.preset.shortName} vs. ${highestTotal.preset.shortName}`
                : "Compare 2+ modalidades"}
        </div>
      </div>
    </section>
  );
}
