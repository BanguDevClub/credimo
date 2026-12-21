import credimoData from "../data/credimo-data.json";
import type {
  IrBracket,
  ModalityResult,
  SelicMonthlyRow,
  SelicResult,
  SimulationConfig,
} from "../types/simulation";
import { annualPercentToMonthlyRate, getIrRateForDays } from "./rates";

const IR_BRACKETS: readonly IrBracket[] = credimoData.irRegressiveBrackets;

interface Tranche {
  depositMonth: number;
  principal: number;
  grossBalance: number;
}

/**
 * Simula rendimento do Tesouro Selic / CDB pós-fixado com IR regressivo lote a lote
 * (cada aporte tem seu próprio prazo em dias corridos para apuração da alíquota de IR),
 * taxa de custódia B3 (0,20% a.a. sobre o excedente de R$ 10.000,00 por padrão) e opção
 * de pagar a parcela da modalidade de referência usando apenas o rendimento líquido mensal
 * (resgate FIFO preservando o principal investido).
 */
export function simulateSelic(
  config: SimulationConfig,
  referenceModality: ModalityResult | undefined,
  horizonMonths: number,
): SelicResult {
  const s = config.selic;
  const effectiveAnnualRatePercent =
    Math.max(0, s.annualRatePercent) * (Math.max(0, s.percentOfSelic) / 100);
  const monthlyGrossRate = annualPercentToMonthlyRate(effectiveAnnualRatePercent, "effective");
  const monthlyCustodyRate = annualPercentToMonthlyRate(
    Math.max(0, s.custodyFeeAnnualPercent),
    "effective",
  );
  const rentMonthlyRate = annualPercentToMonthlyRate(
    Math.max(0, s.rentAnnualAdjustmentPercent),
    "effective",
  );

  const totalMonths = Math.max(1, horizonMonths);

  const initialDeposit =
    s.contributionMode === "fixed" || s.useCustomInitialDeposit
      ? Math.max(0, s.fixedInitialDeposit)
      : Math.max(
          0,
          (referenceModality?.downPaymentAmount ?? 0) + (referenceModality?.upfrontFees ?? 0),
        );

  const tranches: Tranche[] = [];
  if (initialDeposit > 0) {
    tranches.push({
      depositMonth: 0,
      principal: initialDeposit,
      grossBalance: initialDeposit,
    });
  }

  let totalPrincipalContributed = initialDeposit;
  let prevGrossBalance = initialDeposit;
  let prevNetCumulativeYield = 0;
  let custodyFeeCumulative = 0;
  let cumulativeYieldUsed = 0;
  let cumulativeRealizedIr = 0;
  let cumulativeOutOfPocket = 0;
  let monthsFullyCoveredByYield = 0;
  let depletionMonth: number | null = null;

  const rows: SelicMonthlyRow[] = [];

  for (let month = 1; month <= totalMonths; month += 1) {
    const year = Math.ceil(month / 12);

    // 1. Aplica rendimento bruto sobre os lotes já aplicados antes do novo aporte/resgate
    let totalGrossBeforeFee = 0;
    for (const tranche of tranches) {
      tranche.grossBalance *= 1 + monthlyGrossRate;
      totalGrossBeforeFee += tranche.grossBalance;
    }

    // 2. Desconta taxa de custódia B3 sobre o excedente isento (rateada proporcionalmente)
    let custodyFeeMonthly = 0;
    if (
      s.applyCustodyFee &&
      totalGrossBeforeFee > s.custodyExemptionLimit &&
      monthlyCustodyRate > 0
    ) {
      custodyFeeMonthly = (totalGrossBeforeFee - s.custodyExemptionLimit) * monthlyCustodyRate;
      const ratio = Math.max(0, (totalGrossBeforeFee - custodyFeeMonthly) / totalGrossBeforeFee);
      for (const tranche of tranches) {
        tranche.grossBalance *= ratio;
      }
      totalGrossBeforeFee -= custodyFeeMonthly;
    }
    custodyFeeCumulative += custodyFeeMonthly;

    const grossMonthlyYield = totalGrossBeforeFee - prevGrossBalance;

    // 3. Opcional: pagar a parcela da modalidade de referência usando o rendimento líquido mensal
    const refInstallment = referenceModality?.rows[month - 1]?.installment ?? 0;
    let yieldUsedForInstallment = 0;
    let outOfPocketInstallment = refInstallment;
    let realizedIrPaid = 0;

    if (s.payInstallmentFromYield && refInstallment > 0) {
      let targetNetWithdrawal = refInstallment;

      if (!s.allowPrincipalDrawdown) {
        // Limita o resgate ao rendimento líquido gerado no mês (sem consumir o principal)
        let netGainCap = 0;
        if (grossMonthlyYield > 0) {
          const oldestActive = tranches.find((t) => t.grossBalance > 1e-6);
          const holdingDays = oldestActive ? (month - oldestActive.depositMonth) * 30 : 0;
          const marginalIr = getIrRateForDays(holdingDays, IR_BRACKETS);
          netGainCap = grossMonthlyYield * (1 - marginalIr);
        }
        targetNetWithdrawal = Math.min(refInstallment, Math.max(0, netGainCap));
      }

      let remainingNetNeeded = targetNetWithdrawal;

      // Resgate FIFO (lotes mais antigos primeiro) aplicando IR proporcional sobre o lucro
      for (const tranche of tranches) {
        if (remainingNetNeeded <= 1e-6) break;
        if (tranche.grossBalance <= 1e-6) continue;

        const profit = Math.max(0, tranche.grossBalance - tranche.principal);
        const profitRatio = profit / tranche.grossBalance;
        const holdingDays = (month - tranche.depositMonth) * 30;
        const irRate = getIrRateForDays(holdingDays, IR_BRACKETS);
        const netFactor = Math.max(1e-6, 1 - profitRatio * irRate);
        const maxNetFromTranche = tranche.grossBalance * netFactor;

        const netTaken = Math.min(remainingNetNeeded, maxNetFromTranche);
        const grossTaken = netTaken / netFactor;
        const irSlice = grossTaken * profitRatio * irRate;
        const fractionTaken = Math.min(1, grossTaken / tranche.grossBalance);

        tranche.grossBalance = Math.max(0, tranche.grossBalance - grossTaken);
        tranche.principal = Math.max(0, tranche.principal * (1 - fractionTaken));

        yieldUsedForInstallment += netTaken;
        realizedIrPaid += irSlice;
        remainingNetNeeded -= netTaken;
      }

      outOfPocketInstallment = Math.max(0, refInstallment - yieldUsedForInstallment);
      if (outOfPocketInstallment <= 0.01) {
        outOfPocketInstallment = 0;
        monthsFullyCoveredByYield += 1;
      }
      cumulativeYieldUsed += yieldUsedForInstallment;
      cumulativeRealizedIr += realizedIrPaid;
      cumulativeOutOfPocket += outOfPocketInstallment;
    }

    // 4. Novo aporte no final do mês t (mesmo instante de pagamento da parcela do financiamento)
    let contribution = 0;
    if (s.enableMonthlyContributions) {
      if (s.contributionMode === "mirror") {
        contribution = refInstallment;
      } else if (s.contributionMode === "fixed") {
        contribution = Math.max(0, s.fixedMonthlyDeposit);
      } else {
        const currentRent = s.monthlyRent * (1 + rentMonthlyRate) ** (month - 1);
        contribution = Math.max(0, refInstallment - currentRent);
      }
    }

    if (contribution > 0) {
      tranches.push({
        depositMonth: month,
        principal: contribution,
        grossBalance: contribution,
      });
      totalPrincipalContributed += contribution;
    }

    // 5. Apura saldo bruto, provisão de IR regressivo lote a lote e rendimento líquido total
    let grossBalance = 0;
    let irProvision = 0;
    let grossProfitForTax = 0;

    for (const tranche of tranches) {
      grossBalance += tranche.grossBalance;
      const profit = Math.max(0, tranche.grossBalance - tranche.principal);
      if (profit > 0) {
        const holdingDays = (month - tranche.depositMonth) * 30;
        const irRate = getIrRateForDays(holdingDays, IR_BRACKETS);
        irProvision += profit * irRate;
        grossProfitForTax += profit;
      }
    }

    const grossCumulativeYield =
      grossBalance + cumulativeYieldUsed + cumulativeRealizedIr - totalPrincipalContributed;
    const effectiveIrRatePercent =
      grossProfitForTax > 0 ? (irProvision / grossProfitForTax) * 100 : 0;

    const netBalance = grossBalance - irProvision;
    if (
      s.payInstallmentFromYield &&
      s.allowPrincipalDrawdown &&
      depletionMonth === null &&
      totalPrincipalContributed > 0 &&
      netBalance <= 0.01
    ) {
      depletionMonth = month;
    }
    const netCumulativeYield = netBalance + cumulativeYieldUsed - totalPrincipalContributed;
    const netMonthlyYield = netCumulativeYield - prevNetCumulativeYield;

    rows.push({
      month,
      year,
      contribution,
      principalInvested: totalPrincipalContributed,
      grossBalance,
      grossMonthlyYield,
      grossCumulativeYield,
      custodyFeeMonthly,
      custodyFeeCumulative,
      irProvision,
      effectiveIrRatePercent,
      netBalance,
      netCumulativeYield,
      netMonthlyYield,
      yieldUsedForInstallment,
      cumulativeYieldUsed,
      outOfPocketInstallment,
      realizedIrPaid,
      cumulativeRealizedIr,
    });

    prevGrossBalance = grossBalance;
    prevNetCumulativeYield = netCumulativeYield;
  }

  const last = rows[rows.length - 1];

  return {
    referenceModalityId: referenceModality?.preset.id ?? "custom",
    referenceModalityName: referenceModality?.preset.shortName ?? "Personalizado",
    payInstallmentFromYield: s.payInstallmentFromYield,
    allowPrincipalDrawdown: s.allowPrincipalDrawdown,
    depletionMonth,
    initialDeposit,
    effectiveAnnualRatePercent,
    effectiveMonthlyRatePercent: monthlyGrossRate * 100,
    finalPrincipalInvested: last?.principalInvested ?? 0,
    finalGrossBalance: last?.grossBalance ?? 0,
    finalGrossYield: last?.grossCumulativeYield ?? 0,
    finalCustodyFees: last?.custodyFeeCumulative ?? 0,
    finalIrProvision: last?.irProvision ?? 0,
    finalEffectiveIrPercent: last?.effectiveIrRatePercent ?? 0,
    finalNetBalance: last?.netBalance ?? 0,
    finalNetYield: last?.netCumulativeYield ?? 0,
    finalNetMonthlyYield: last?.netMonthlyYield ?? 0,
    finalYieldUsedForInstallments: cumulativeYieldUsed,
    finalOutOfPocketPaid: cumulativeOutOfPocket,
    finalRealizedIrPaid: cumulativeRealizedIr,
    monthsFullyCoveredByYield,
    rows,
  };
}
