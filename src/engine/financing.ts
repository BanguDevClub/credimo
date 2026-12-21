import credimoData from "../data/credimo-data.json";
import type {
  MipAgeBracket,
  ModalityOverride,
  ModalityPreset,
  ModalityResult,
  MonthlyModalityRow,
  SimulationConfig,
} from "../types/simulation";
import {
  annualPercentToMonthlyRate,
  computePricePayment,
  estimateAnnualCetPercent,
  getMipMonthlyPercentForAge,
  monthlyRateToEffectiveAnnualPercent,
} from "./rates";

const MIP_BRACKETS: readonly MipAgeBracket[] = credimoData.mipAgeBrackets;

export const SERIES_COLORS: Record<string, string> = {
  "series-emerald": "#059669",
  "series-teal": "#0D9488",
  "series-cyan": "#0891B2",
  "series-sky": "#0284C7",
  "series-blue": "#2563EB",
  "series-indigo": "#4F46E5",
  "series-amber": "#D97706",
  "series-rose": "#E11D48",
  "series-orange": "#EA580C",
  "series-red": "#B91C1C",
  "series-violet": "#7C3AED",
  "series-selic": "#16A34A",
};

export function getPresetColor(colorToken: string): string {
  return SERIES_COLORS[colorToken] ?? "#2563EB";
}

export function resolveRegionalInterest(preset: ModalityPreset, config: SimulationConfig): number {
  if (!preset.annualInterestByRegion) {
    return preset.annualInterestPercent;
  }
  const regionRates = preset.annualInterestByRegion[config.region];
  return config.isCotistaFgts ? regionRates.cotista : regionRates.nao_cotista;
}

export function buildDefaultOverrides(
  presets: readonly ModalityPreset[],
  region: SimulationConfig["region"],
  isCotistaFgts: boolean,
): Record<string, ModalityOverride> {
  const overrides: Record<string, ModalityOverride> = {};
  for (const preset of presets) {
    const rate = preset.annualInterestByRegion
      ? isCotistaFgts
        ? preset.annualInterestByRegion[region].cotista
        : preset.annualInterestByRegion[region].nao_cotista
      : preset.annualInterestPercent;
    overrides[preset.id] = {
      enabled: preset.enabledByDefault,
      annualInterestPercent: rate,
      subsidy: preset.defaultSubsidy,
      monthlyAdminFee: preset.monthlyAdminFee,
      upfrontEvaluationFee: preset.upfrontEvaluationFee,
      tacFee: preset.tacFee,
    };
  }
  return overrides;
}

export function getDefaultSimulationConfig(): SimulationConfig {
  const d = credimoData.defaults;
  const presets = credimoData.presets as ModalityPreset[];
  return {
    propertyValue: d.propertyValue,
    downPaymentPercent: d.downPaymentPercent,
    termMonths: d.termMonths,
    borrowerAge: d.borrowerAge,
    familyIncome: d.familyIncome,
    isCotistaFgts: d.isCotistaFgts,
    region: d.region as SimulationConfig["region"],
    amortizationSystem: d.amortizationSystem as SimulationConfig["amortizationSystem"],
    rateConvention: d.rateConvention as SimulationConfig["rateConvention"],
    useAgeBasedMip: d.useAgeBasedMip,
    customMipMonthlyPercent: d.customMipMonthlyPercent,
    dfiMonthlyPercent: d.dfiMonthlyPercent,
    includeUpfrontFeesInTotal: d.includeUpfrontFeesInTotal,
    trAnnualPercent: d.trAnnualPercent,
    inccAnnualPercent: d.inccAnnualPercent,
    sfhCeilingValue: d.sfhCeilingValue,
    sfhCeilingAnnualRate: d.sfhCeilingAnnualRate,
    extraAmortizationMonthly: d.extraAmortizationMonthly,
    extraAmortizationMode: d.extraAmortizationMode as SimulationConfig["extraAmortizationMode"],
    fgts: {
      enabled: d.fgts.enabled,
      mode: d.fgts.mode as SimulationConfig["fgts"]["mode"],
      initialBalance: d.fgts.initialBalance,
      depositPercentOfIncome: d.fgts.depositPercentOfIncome,
      annualInterestPercent: d.fgts.annualInterestPercent,
      intervalMonths: d.fgts.intervalMonths,
      maxInstallmentReductionPercent: d.fgts.maxInstallmentReductionPercent,
    },
    consortium: {
      termMonths: d.consortium.termMonths,
      adminFeeTotalPercent: d.consortium.adminFeeTotalPercent,
      reserveFundPercent: d.consortium.reserveFundPercent,
      insuranceMonthlyPercent: d.consortium.insuranceMonthlyPercent,
      correctionMode: d.consortium
        .correctionMode as SimulationConfig["consortium"]["correctionMode"],
      bidPercent: d.consortium.bidPercent,
      bidType: d.consortium.bidType as SimulationConfig["consortium"]["bidType"],
      contemplationMonth: d.consortium.contemplationMonth,
      bidStrategy: d.consortium.bidStrategy as SimulationConfig["consortium"]["bidStrategy"],
      returnReserveFundAtEnd: d.consortium.returnReserveFundAtEnd,
    },
    selic: {
      annualRatePercent: d.selic.annualRatePercent,
      percentOfSelic: d.selic.percentOfSelic,
      custodyFeeAnnualPercent: d.selic.custodyFeeAnnualPercent,
      custodyExemptionLimit: d.selic.custodyExemptionLimit,
      applyCustodyFee: d.selic.applyCustodyFee,
      enableMonthlyContributions: d.selic.enableMonthlyContributions,
      useCustomInitialDeposit: d.selic.useCustomInitialDeposit,
      payInstallmentFromYield: d.selic.payInstallmentFromYield,
      allowPrincipalDrawdown: d.selic.allowPrincipalDrawdown,
      contributionMode: d.selic.contributionMode as SimulationConfig["selic"]["contributionMode"],
      fixedInitialDeposit: d.selic.fixedInitialDeposit,
      fixedMonthlyDeposit: d.selic.fixedMonthlyDeposit,
      monthlyRent: d.selic.monthlyRent,
      rentAnnualAdjustmentPercent: d.selic.rentAnnualAdjustmentPercent,
    },
    overrides: buildDefaultOverrides(
      presets,
      d.region as SimulationConfig["region"],
      d.isCotistaFgts,
    ),
    referenceModalityId: "banco-itau",
  };
}

function simulateFinancingModality(
  preset: ModalityPreset,
  override: ModalityOverride,
  config: SimulationConfig,
): ModalityResult {
  const warnings: string[] = [];
  const propertyValue = Math.max(10000, config.propertyValue);
  const rawDownPayment =
    propertyValue * (Math.max(0, Math.min(95, config.downPaymentPercent)) / 100);
  const maxSubsidyForRegion = preset.subsidyMaxByRegion
    ? preset.subsidyMaxByRegion[config.region]
    : undefined;
  const subsidyApplied =
    maxSubsidyForRegion !== undefined
      ? Math.max(0, Math.min(override.subsidy, maxSubsidyForRegion))
      : Math.max(0, override.subsidy);

  const financedRaw = Math.max(0, propertyValue - rawDownPayment - subsidyApplied);
  const maxByCeiling = preset.maxFinancedAmount ?? financedRaw;
  const financedAmount = Math.min(financedRaw, maxByCeiling);
  const downPaymentAmount = Math.max(0, propertyValue - financedAmount - subsidyApplied);

  if (preset.propertyCeiling !== null && propertyValue > preset.propertyCeiling) {
    warnings.push(
      `Valor do imóvel acima do teto do ${preset.shortName} (${formatShortBrl(preset.propertyCeiling)}).`,
    );
  }
  if (preset.incomeLimit && config.familyIncome > preset.incomeLimit) {
    warnings.push(
      `Renda familiar acima do limite do ${preset.shortName} (${formatShortBrl(preset.incomeLimit)}).`,
    );
  }
  if (preset.maxFinancedAmount && financedRaw > preset.maxFinancedAmount) {
    warnings.push(
      `Valor financiado limitado ao teto de ${formatShortBrl(preset.maxFinancedAmount)} (diferença somada à entrada).`,
    );
  }

  const effectiveTermLimit = Math.min(
    Math.max(12, override.customTermMonths ?? config.termMonths),
    preset.maxTermMonths,
  );
  if (config.termMonths > preset.maxTermMonths) {
    warnings.push(`Prazo ajustado para o máximo da modalidade (${preset.maxTermMonths} meses).`);
  }

  const ageAtEnd = config.borrowerAge + effectiveTermLimit / 12;
  if (ageAtEnd > 80.5) {
    warnings.push("Idade ao término ultrapassa 80 anos e 6 meses (regra típica de seguradoras).");
  }

  const annualInterestPercent = Math.max(0, override.annualInterestPercent);
  const monthlyInterestRate = annualPercentToMonthlyRate(
    annualInterestPercent,
    config.rateConvention,
  );
  const monthlyTrRate = annualPercentToMonthlyRate(config.trAnnualPercent, "effective");
  const monthlyFgtsBaseRate = annualPercentToMonthlyRate(
    Math.max(0, config.fgts.annualInterestPercent),
    "effective",
  );
  const fgtsMonthlyDeposit =
    Math.max(0, config.familyIncome) * (Math.max(0, config.fgts.depositPercentOfIncome) / 100);
  const fgtsEligible =
    config.fgts.enabled && config.isCotistaFgts && propertyValue <= config.sfhCeilingValue;

  if (config.fgts.enabled && !config.isCotistaFgts) {
    warnings.push("Uso do FGTS requer perfil cotista (mínimo 36 meses sob regime FGTS).");
  } else if (config.fgts.enabled && propertyValue > config.sfhCeilingValue) {
    warnings.push(
      `Uso do FGTS bloqueado: imóvel acima do teto SFH (${formatShortBrl(config.sfhCeilingValue)}).`,
    );
  }

  const upfrontFees = Math.max(0, override.upfrontEvaluationFee) + Math.max(0, override.tacFee);
  const initialFeeCharge = config.includeUpfrontFeesInTotal ? upfrontFees : 0;

  const regime: "SFH" | "SFI" =
    annualInterestPercent > config.sfhCeilingAnnualRate || propertyValue > config.sfhCeilingValue
      ? "SFI"
      : "SFH";

  if (regime === "SFI" && preset.group === "bank") {
    warnings.push("Enquadramento estimado no SFI (juros > 12% a.a. ou imóvel acima do teto SFH).");
  }

  const rows: MonthlyModalityRow[] = [];
  let balance = financedAmount;
  let fgtsBalance = Math.max(0, config.fgts.initialBalance);
  let remainingMonthsForTerm = effectiveTermLimit;
  let cumulativePaid = initialFeeCharge;
  let cumulativeAmortization = 0;
  let cumulativeExtraAmortization = 0;
  let cumulativeFgtsAmortization = 0;
  let cumulativeInterest = 0;
  let cumulativeCorrection = 0;
  let cumulativeInsurance = 0;
  let cumulativeFees = initialFeeCharge;

  const outflows: number[] = [];

  for (let month = 1; month <= effectiveTermLimit; month += 1) {
    if (balance <= 0.01) break;

    const year = Math.ceil(month / 12);
    const monthsRemaining = Math.max(1, remainingMonthsForTerm);
    const openingBalance = balance;
    const monetaryCorrection = openingBalance * monthlyTrRate;
    const correctedBalance = openingBalance + monetaryCorrection;

    const interest = correctedBalance * monthlyInterestRate;
    let baseAmortization = 0;

    if (config.amortizationSystem === "SAC") {
      baseAmortization = correctedBalance / monthsRemaining;
    } else {
      const pricePayment = computePricePayment(
        correctedBalance,
        monthlyInterestRate,
        monthsRemaining,
      );
      baseAmortization = Math.max(0, pricePayment - interest);
    }

    if (baseAmortization > correctedBalance) {
      baseAmortization = correctedBalance;
    }

    const currentAge = config.borrowerAge + Math.floor((month - 1) / 12);
    const appliedMipPercent = config.useAgeBasedMip
      ? getMipMonthlyPercentForAge(currentAge, MIP_BRACKETS, config.customMipMonthlyPercent)
      : Math.max(0, config.customMipMonthlyPercent);

    const mipInsurance = correctedBalance * (appliedMipPercent / 100);
    const dfiInsurance = propertyValue * (Math.max(0, config.dfiMonthlyPercent) / 100);
    const adminFee = Math.max(0, override.monthlyAdminFee);
    const regularBilledInstallment =
      baseAmortization + interest + mipInsurance + dfiInsurance + adminFee;

    const balanceAfterBase = Math.max(0, correctedBalance - baseAmortization);
    const extraAmortization =
      config.extraAmortizationMonthly > 0
        ? Math.min(balanceAfterBase, config.extraAmortizationMonthly)
        : 0;
    const balanceAfterExtra = Math.max(0, balanceAfterBase - extraAmortization);

    // Atualiza saldo estimado de FGTS (rendimento 3% a.a. + TR + depósito CLT de 8% da renda bruta)
    let fgtsAmortization = 0;
    let closingBalance = balanceAfterExtra;
    const monthlyInstallmentLine = regularBilledInstallment + extraAmortization;

    if (fgtsEligible) {
      fgtsBalance = fgtsBalance * (1 + monthlyFgtsBaseRate + monthlyTrRate) + fgtsMonthlyDeposit;
      if (config.fgts.mode === "balance_24m") {
        const interval = Math.max(12, Math.round(config.fgts.intervalMonths));
        if (month % interval === 0 && balanceAfterExtra > 0 && fgtsBalance > 0) {
          fgtsAmortization = Math.min(balanceAfterExtra, fgtsBalance);
          fgtsBalance = Math.max(0, fgtsBalance - fgtsAmortization);
          closingBalance = Math.max(0, balanceAfterExtra - fgtsAmortization);
        }
      } else {
        // Redução mensal de parte das prestações: até 80% da parcela usando o saldo/depósito FGTS disponível
        const maxByRule =
          regularBilledInstallment *
          (Math.max(0, config.fgts.maxInstallmentReductionPercent) / 100);
        fgtsAmortization = Math.min(maxByRule, fgtsBalance);
        fgtsBalance = Math.max(0, fgtsBalance - fgtsAmortization);
      }
    }

    const totalEconomicPayment =
      config.fgts.mode === "balance_24m" && fgtsEligible
        ? monthlyInstallmentLine + fgtsAmortization
        : monthlyInstallmentLine;

    cumulativePaid += totalEconomicPayment;
    cumulativeAmortization +=
      baseAmortization +
      extraAmortization +
      (config.fgts.mode === "balance_24m" && fgtsEligible ? fgtsAmortization : 0);
    cumulativeExtraAmortization += extraAmortization;
    cumulativeFgtsAmortization += fgtsAmortization;
    cumulativeInterest += interest;
    cumulativeCorrection += monetaryCorrection;
    cumulativeInsurance += mipInsurance + dfiInsurance;
    cumulativeFees += adminFee;

    rows.push({
      month,
      year,
      openingBalance,
      monetaryCorrection,
      correctedBalance,
      amortization: baseAmortization,
      interest,
      mipInsurance,
      dfiInsurance,
      adminFee,
      reserveFund: 0,
      extraAmortization,
      fgtsAmortization,
      installment: monthlyInstallmentLine,
      closingBalance,
      cumulativePaid,
      cumulativeAmortization,
      cumulativeExtraAmortization,
      cumulativeFgtsAmortization,
      cumulativeInterest,
      cumulativeCorrection,
      cumulativeInsurance,
      cumulativeFees,
      cumulativeReserveFund: 0,
      appliedMipPercent,
      bidPaid: 0,
    });

    outflows.push(totalEconomicPayment);
    balance = closingBalance;

    const totalExtraPrincipal =
      extraAmortization +
      (config.fgts.mode === "balance_24m" && fgtsEligible ? fgtsAmortization : 0);

    if (
      totalExtraPrincipal > 0 &&
      config.extraAmortizationMode === "reduce_term" &&
      balance > 0.01
    ) {
      if (config.amortizationSystem === "SAC") {
        const targetBaseAmort = financedAmount / effectiveTermLimit;
        const estimatedLeft = Math.ceil(balance / Math.max(1, targetBaseAmort));
        remainingMonthsForTerm = Math.max(1, Math.min(monthsRemaining - 1, estimatedLeft));
      } else {
        const targetPmt = computePricePayment(
          financedAmount,
          monthlyInterestRate,
          effectiveTermLimit,
        );
        if (monthlyInterestRate === 0) {
          remainingMonthsForTerm = Math.max(
            1,
            Math.min(monthsRemaining - 1, Math.ceil(balance / Math.max(1, targetPmt))),
          );
        } else if (targetPmt > balance * monthlyInterestRate) {
          const nLeft = Math.ceil(
            -Math.log(1 - (balance * monthlyInterestRate) / targetPmt) /
              Math.log(1 + monthlyInterestRate),
          );
          remainingMonthsForTerm = Math.max(1, Math.min(monthsRemaining - 1, nLeft));
        } else {
          remainingMonthsForTerm = Math.max(1, monthsRemaining - 1);
        }
      }
    } else {
      remainingMonthsForTerm = Math.max(1, monthsRemaining - 1);
    }
  }

  const firstRow = rows[0];
  const lastRow = rows[rows.length - 1];
  const firstInstallment = firstRow ? firstRow.installment : 0;
  const lastInstallment = lastRow ? lastRow.installment : 0;
  const effectiveTermMonths = rows.length;
  const totalWithoutUpfront = cumulativePaid - initialFeeCharge;
  const averageInstallment =
    effectiveTermMonths > 0 ? totalWithoutUpfront / effectiveTermMonths : 0;
  let maxInstallment = 0;
  for (const r of rows) {
    if (r.installment > maxInstallment) maxInstallment = r.installment;
  }

  const incomeCommitmentFirstPercent =
    config.familyIncome > 0 ? (firstInstallment / config.familyIncome) * 100 : 0;

  if (incomeCommitmentFirstPercent > 30) {
    warnings.push(
      `1ª parcela compromete ${incomeCommitmentFirstPercent.toFixed(1).replace(".", ",")}% da renda (limite usual: 30%).`,
    );
  }

  const estimatedCetAnnualPercent = estimateAnnualCetPercent(
    Math.max(0, financedAmount - initialFeeCharge),
    outflows,
  );

  return {
    preset,
    colorHex: getPresetColor(preset.colorToken),
    financedAmount,
    downPaymentAmount,
    subsidyApplied,
    upfrontFees: initialFeeCharge,
    effectiveTermMonths,
    annualInterestPercent,
    monthlyInterestPercent: monthlyInterestRate * 100,
    effectiveAnnualPercent: monthlyRateToEffectiveAnnualPercent(monthlyInterestRate),
    firstInstallment,
    lastInstallment,
    averageInstallment,
    maxInstallment,
    totalPaid: cumulativePaid,
    totalInterest: cumulativeInterest,
    totalCorrection: cumulativeCorrection,
    totalInsurance: cumulativeInsurance,
    totalFees: cumulativeFees,
    totalReserveFund: 0,
    reserveFundReturned: 0,
    totalAmortization: cumulativeAmortization,
    totalExtraAmortization: cumulativeExtraAmortization,
    totalFgtsAmortization: cumulativeFgtsAmortization,
    incomeCommitmentFirstPercent,
    estimatedCetAnnualPercent,
    regime,
    warnings,
    rows,
  };
}

function simulateConsortiumModality(
  preset: ModalityPreset,
  override: ModalityOverride,
  config: SimulationConfig,
): ModalityResult {
  const warnings: string[] = [];
  const c = config.consortium;
  const termMonths = Math.max(12, Math.min(override.customTermMonths ?? c.termMonths, 300));
  const initialLetter = Math.max(10000, config.propertyValue);
  const inccAnnual = Math.max(0, config.inccAnnualPercent);
  const inccMonthlyRate = annualPercentToMonthlyRate(inccAnnual, "effective");

  const adminTotalPct = Math.max(0, c.adminFeeTotalPercent) / 100;
  const reserveTotalPct = Math.max(0, c.reserveFundPercent) / 100;
  const insuranceMonthlyPct = Math.max(0, c.insuranceMonthlyPercent) / 100;
  const upfrontFees = Math.max(0, override.upfrontEvaluationFee) + Math.max(0, override.tacFee);
  const initialFeeCharge = config.includeUpfrontFeesInTotal ? upfrontFees : 0;

  let currentLetter = initialLetter;
  // Percentual restante da carta a pagar (começa em 100%)
  let remainingCommonShare = 1.0;
  let remainingMonths = termMonths;

  let cumulativePaid = initialFeeCharge;
  let cumulativeAmortization = 0;
  let cumulativeCorrection = 0;
  let cumulativeInsurance = 0;
  let cumulativeFees = initialFeeCharge;
  let cumulativeReserveFund = 0;

  const rows: MonthlyModalityRow[] = [];
  const outflows: number[] = [];

  for (let month = 1; month <= termMonths; month += 1) {
    if (remainingCommonShare <= 1e-6 || remainingMonths <= 0) break;

    const year = Math.ceil(month / 12);
    let correctionDeltaLetter = 0;

    if (c.correctionMode === "monthly" && month > 1) {
      correctionDeltaLetter = currentLetter * inccMonthlyRate;
      currentLetter += correctionDeltaLetter;
    } else if (c.correctionMode === "annual" && month > 1 && (month - 1) % 12 === 0) {
      const annualFactor = inccAnnual / 100;
      correctionDeltaLetter = currentLetter * annualFactor;
      currentLetter += correctionDeltaLetter;
    }

    const totalRemainingWithCharges =
      currentLetter * remainingCommonShare * (1 + adminTotalPct + reserveTotalPct);
    const openingBalance = totalRemainingWithCharges;

    // Correção monetária incidente sobre o saldo devedor remanescente
    const monetaryCorrection =
      correctionDeltaLetter * remainingCommonShare * (1 + adminTotalPct + reserveTotalPct);

    const commonShareMonth = remainingCommonShare / remainingMonths;
    const amortization = currentLetter * commonShareMonth;
    const adminFee = amortization * adminTotalPct;
    const reserveFund = amortization * reserveTotalPct;
    const insurance = openingBalance * insuranceMonthlyPct;

    let bidPaid = 0;
    let bidShare = 0;
    let bidAmortization = 0;
    let bidAdminFee = 0;
    let bidReserveFund = 0;
    if (c.bidPercent > 0 && month === c.contemplationMonth) {
      bidShare = Math.min(remainingCommonShare - commonShareMonth, c.bidPercent / 100);
      if (bidShare > 0 && c.bidType === "own") {
        bidAmortization = currentLetter * bidShare;
        bidAdminFee = bidAmortization * adminTotalPct;
        bidReserveFund = bidAmortization * reserveTotalPct;
        bidPaid = bidAmortization + bidAdminFee + bidReserveFund;
      }
    }

    remainingCommonShare = Math.max(0, remainingCommonShare - commonShareMonth - bidShare);

    if (bidShare > 0 && c.bidStrategy === "reduce_term" && commonShareMonth > 0) {
      const newMonths = Math.max(0, Math.round(remainingCommonShare / commonShareMonth));
      remainingMonths = newMonths;
    } else {
      remainingMonths = Math.max(0, remainingMonths - 1);
    }

    const installment = amortization + adminFee + reserveFund + insurance + bidPaid;
    const closingBalance =
      currentLetter * remainingCommonShare * (1 + adminTotalPct + reserveTotalPct);

    cumulativePaid += installment;
    cumulativeAmortization += amortization + bidAmortization;
    cumulativeCorrection += monetaryCorrection;
    cumulativeInsurance += insurance;
    cumulativeFees += adminFee + bidAdminFee;
    cumulativeReserveFund += reserveFund + bidReserveFund;

    rows.push({
      month,
      year,
      openingBalance,
      monetaryCorrection,
      correctedBalance: openingBalance,
      amortization,
      interest: 0,
      mipInsurance: insurance,
      dfiInsurance: 0,
      adminFee,
      reserveFund,
      extraAmortization: 0,
      fgtsAmortization: 0,
      installment,
      closingBalance,
      cumulativePaid,
      cumulativeAmortization,
      cumulativeExtraAmortization: 0,
      cumulativeFgtsAmortization: 0,
      cumulativeInterest: 0,
      cumulativeCorrection,
      cumulativeInsurance,
      cumulativeFees,
      cumulativeReserveFund,
      letterValue: currentLetter,
      appliedMipPercent: c.insuranceMonthlyPercent,
      bidPaid,
    });

    outflows.push(installment);
  }

  const reserveFundReturned = c.returnReserveFundAtEnd ? cumulativeReserveFund : 0;
  const firstInstallment = rows[0]?.installment ?? 0;
  const lastInstallment = rows[rows.length - 1]?.installment ?? 0;
  const effectiveTermMonths = rows.length;
  const totalWithoutUpfront = cumulativePaid - initialFeeCharge;
  const averageInstallment =
    effectiveTermMonths > 0 ? totalWithoutUpfront / effectiveTermMonths : 0;
  let maxInstallment = 0;
  for (const r of rows) {
    if (r.installment > maxInstallment) maxInstallment = r.installment;
  }

  const netCreditBase =
    c.bidType === "embedded" && c.bidPercent > 0
      ? initialLetter * Math.max(0, 1 - c.bidPercent / 100)
      : initialLetter;

  const estimatedCetAnnualPercent = estimateAnnualCetPercent(
    Math.max(0, netCreditBase - initialFeeCharge),
    outflows,
  );

  const incomeCommitmentFirstPercent =
    config.familyIncome > 0 ? (firstInstallment / config.familyIncome) * 100 : 0;

  if (incomeCommitmentFirstPercent > 30) {
    warnings.push(
      `1ª parcela compromete ${incomeCommitmentFirstPercent.toFixed(1).replace(".", ",")}% da renda.`,
    );
  }
  if (c.bidType === "embedded" && c.bidPercent > 0) {
    warnings.push(
      `Lance embutido de ${c.bidPercent}% reduz o crédito líquido disponível na contemplação (mês ${c.contemplationMonth}).`,
    );
  }
  warnings.push("Consórcio não garante entrega imediata do imóvel: depende de sorteio ou lance.");

  return {
    preset,
    colorHex: getPresetColor(preset.colorToken),
    financedAmount: netCreditBase,
    downPaymentAmount: 0,
    subsidyApplied: 0,
    upfrontFees: initialFeeCharge,
    effectiveTermMonths,
    annualInterestPercent: 0,
    monthlyInterestPercent: 0,
    effectiveAnnualPercent: 0,
    firstInstallment,
    lastInstallment,
    averageInstallment,
    maxInstallment,
    totalPaid: cumulativePaid - reserveFundReturned,
    totalInterest: 0,
    totalCorrection: cumulativeCorrection,
    totalInsurance: cumulativeInsurance,
    totalFees: cumulativeFees,
    totalReserveFund: cumulativeReserveFund,
    reserveFundReturned,
    totalAmortization: cumulativeAmortization,
    totalExtraAmortization: 0,
    totalFgtsAmortization: 0,
    incomeCommitmentFirstPercent,
    estimatedCetAnnualPercent,
    regime: "CONSÓRCIO",
    warnings,
    rows,
  };
}

export function simulateModality(preset: ModalityPreset, config: SimulationConfig): ModalityResult {
  const defaultOverride: ModalityOverride = {
    enabled: preset.enabledByDefault,
    annualInterestPercent: resolveRegionalInterest(preset, config),
    subsidy: preset.defaultSubsidy,
    monthlyAdminFee: preset.monthlyAdminFee,
    upfrontEvaluationFee: preset.upfrontEvaluationFee,
    tacFee: preset.tacFee,
  };
  const override = config.overrides[preset.id] ?? defaultOverride;

  if (preset.kind === "consortium") {
    return simulateConsortiumModality(preset, override, config);
  }
  return simulateFinancingModality(preset, override, config);
}

export function simulateAllModalities(
  presets: readonly ModalityPreset[],
  config: SimulationConfig,
): ModalityResult[] {
  return presets.map((preset) => simulateModality(preset, config));
}

function formatShortBrl(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  }).format(value);
}
