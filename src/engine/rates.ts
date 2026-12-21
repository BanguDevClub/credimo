import type { IrBracket, MipAgeBracket, RateConvention } from "../types/simulation";

/**
 * Converte taxa anual (%) para taxa mensal decimal.
 * - "nominal": taxa nominal brasileira (ex.: 12% a.a. / 12 = 1% a.m.)
 * - "effective": taxa efetiva composta (1 + i_a)^(1/12) - 1
 */
export function annualPercentToMonthlyRate(
  annualPercent: number,
  convention: RateConvention = "effective",
): number {
  const annual = Math.max(0, annualPercent) / 100;
  if (annual === 0) return 0;
  if (convention === "nominal") {
    return annual / 12;
  }
  return (1 + annual) ** (1 / 12) - 1;
}

/**
 * Converte taxa mensal decimal para taxa anual efetiva (%).
 */
export function monthlyRateToEffectiveAnnualPercent(monthlyRate: number): number {
  if (monthlyRate <= -1) return -100;
  return ((1 + monthlyRate) ** 12 - 1) * 100;
}

/**
 * Retorna a alíquota mensal (%) de MIP segundo a faixa etária.
 */
export function getMipMonthlyPercentForAge(
  age: number,
  brackets: readonly MipAgeBracket[],
  fallbackPercent: number,
): number {
  const clampedAge = Math.max(18, Math.min(80, Math.floor(age)));
  for (const bracket of brackets) {
    if (clampedAge >= bracket.minAge && clampedAge <= bracket.maxAge) {
      return bracket.monthlyPercent;
    }
  }
  const last = brackets[brackets.length - 1];
  return last ? last.monthlyPercent : fallbackPercent;
}

/**
 * Retorna a alíquota de IR regressivo (decimal) conforme dias corridos.
 */
export function getIrRateForDays(days: number, brackets: readonly IrBracket[]): number {
  for (const bracket of brackets) {
    if (bracket.maxDays === null || days <= bracket.maxDays) {
      return bracket.ratePercent / 100;
    }
  }
  return 0.15;
}

/**
 * Calcula a parcela do sistema Price (Tabela Francesa).
 */
export function computePricePayment(
  principal: number,
  monthlyRate: number,
  remainingMonths: number,
): number {
  if (remainingMonths <= 0 || principal <= 0) return 0;
  if (monthlyRate === 0) return principal / remainingMonths;
  const factor = (1 + monthlyRate) ** remainingMonths;
  return (principal * (monthlyRate * factor)) / (factor - 1);
}

/**
 * Estima a Taxa Interna de Retorno mensal (CET) pelo método de bisseção.
 * `initialNetProceeds`: valor efetivamente recebido (financiado - tarifas iniciais pagas no ato).
 * `cashOutflows`: pagamentos mensais do mês 1 até n.
 */
export function estimateAnnualCetPercent(
  initialNetProceeds: number,
  cashOutflows: readonly number[],
): number {
  if (initialNetProceeds <= 0 || cashOutflows.length === 0) return 0;

  let totalOutflow = 0;
  for (const flow of cashOutflows) totalOutflow += flow;
  if (totalOutflow <= initialNetProceeds) return 0;

  const npv = (monthlyRate: number): number => {
    let pv = -initialNetProceeds;
    let discount = 1;
    for (const flow of cashOutflows) {
      discount *= 1 + monthlyRate;
      pv += flow / discount;
      if (!Number.isFinite(pv)) break;
    }
    return pv;
  };

  let low = 0;
  let high = 0.05; // 79,6% a.a.
  while (npv(high) > 0 && high < 0.5) {
    high *= 2;
  }
  if (npv(high) > 0) return monthlyRateToEffectiveAnnualPercent(high);

  for (let i = 0; i < 64; i += 1) {
    const mid = (low + high) / 2;
    const val = npv(mid);
    if (Math.abs(val) < 1e-6) {
      return monthlyRateToEffectiveAnnualPercent(mid);
    }
    if (val > 0) {
      low = mid;
    } else {
      high = mid;
    }
  }

  return monthlyRateToEffectiveAnnualPercent((low + high) / 2);
}
