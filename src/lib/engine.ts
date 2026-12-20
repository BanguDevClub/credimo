import type {
  BankData,
  ConsortiumData,
  McmvTierData,
  MonthlyScheduleRow,
  SelicMonthlyRow,
  SelicSimulationResult,
  SimulationInput,
  SimulationResult,
} from "../types/simulation.ts";
import { BANKS, CONSORTIUMS, credimoData, MCMV_TIERS, MIP_BANDS, SELIC_DATA } from "./data.ts";

export function annualEffectiveToMonthly(annualRate: number): number {
  if (annualRate <= 0) return 0;
  return (1 + annualRate) ** (1 / 12) - 1;
}

export function annualNominalToMonthly(annualRate: number): number {
  if (annualRate <= 0) return 0;
  return annualRate / 12;
}

export function getMipRateForAge(age: number): number {
  const clamped = Math.max(18, Math.floor(age));
  const band = MIP_BANDS.find((b) => clamped >= b.minAge && clamped <= b.maxAge);
  return band ? band.monthlyRate : (MIP_BANDS[MIP_BANDS.length - 1]?.monthlyRate ?? 0.0029);
}

/**
 * Estima o subsídio do MCMV (Faixas 1 e 2) com curva decrescente por renda.
 * Nota: trata-se de estimativa educacional baseada nos tetos regionais oficiais.
 */
export function estimateMcmvSubsidy(
  tier: McmvTierData,
  familyIncome: number,
  region: SimulationInput["region"],
): number {
  if (!tier.hasSubsidy) return 0;
  const maxSubsidy = credimoData.mcmv.subsidyByRegion[region].maxSubsidy;
  if (familyIncome <= 1800) return maxSubsidy;
  const upperIncome = 5000;
  if (familyIncome >= upperIncome) return 0;
  const ratio = (upperIncome - familyIncome) / (upperIncome - 1800);
  return Math.round(maxSubsidy * ratio * ratio);
}

export function resolveMcmvTier(
  familyIncome: number,
  region: SimulationInput["region"],
  isCotista: boolean,
): { tier: McmvTierData; nominalRateAnnual: number; subTierLabel?: string } | null {
  const tier = MCMV_TIERS.find((t) => familyIncome >= t.incomeMin && familyIncome <= t.incomeMax);
  if (!tier) return null;

  if (tier.subTiers && tier.subTiers.length > 0) {
    const matched =
      tier.subTiers.find((st) => familyIncome <= st.incomeMax) ??
      tier.subTiers[tier.subTiers.length - 1];
    if (!matched) return null;
    return {
      tier,
      nominalRateAnnual: isCotista ? matched.rateCotista : matched.rateNaoCotista,
      subTierLabel: matched.label,
    };
  }

  const isNorthOrNortheast = region === "norte" || region === "nordeste";
  let rate = 0;
  if (isCotista) {
    rate = isNorthOrNortheast
      ? (tier.rateCotistaNorteNordeste ?? 0.04)
      : (tier.rateCotistaDemais ?? 0.0425);
  } else {
    rate = isNorthOrNortheast
      ? (tier.rateNaoCotistaNorteNordeste ?? 0.045)
      : (tier.rateNaoCotistaDemais ?? 0.0475);
  }
  return { tier, nominalRateAnnual: rate };
}

/**
 * Calcula a Taxa Interna de Retorno (anualizada) aproximada (CET) via bisseção.
 */
export function computeApproxCetAnnual(netLoanAmount: number, monthlyOutflows: number[]): number {
  if (netLoanAmount <= 0 || monthlyOutflows.length === 0) return 0;
  const totalOut = monthlyOutflows.reduce((sum, v) => sum + v, 0);
  if (totalOut <= netLoanAmount) return 0;

  const npv = (monthlyRate: number): number => {
    let pv = 0;
    let factor = 1;
    const step = 1 + monthlyRate;
    for (let i = 0; i < monthlyOutflows.length; i++) {
      factor *= step;
      const cash = monthlyOutflows[i] ?? 0;
      pv += cash / factor;
    }
    return pv - netLoanAmount;
  };

  let low = 0;
  let high = 0.08; // ~151% a.a.
  for (let iter = 0; iter < 50; iter++) {
    const mid = (low + high) / 2;
    if (npv(mid) > 0) {
      low = mid;
    } else {
      high = mid;
    }
  }
  const monthlyIrr = (low + high) / 2;
  return (1 + monthlyIrr) ** 12 - 1;
}

interface LoanConfig {
  id: string;
  label: string;
  shortLabel: string;
  category: "mcmv" | "procotista" | "bank";
  colorLight: string;
  colorDark: string;
  nominalRateAnnual: number;
  rateLabel: string;
  maxLtv: number;
  maxCredit?: number;
  maxTermMonths: number;
  evaluationFee: number;
  adminFeeMonthly: number;
  subsidyAmount: number;
  sfhQualified: boolean;
  eligible: boolean;
  ineligibilityReason?: string;
  initialWarnings?: string[];
}

function buildAcquisitionCosts(
  input: SimulationInput,
  evaluationFee: number,
  sfhQualified: boolean,
  isConsortium: boolean,
) {
  if (!input.includeAcquisitionCosts) {
    return { itbi: 0, evaluationFee: 0, registryFee: 0, deedFee: 0, total: 0 };
  }
  const itbi = input.propertyValue * input.itbiRate;
  const registryMultiplier =
    input.firstPropertySfh && (sfhQualified || isConsortium)
      ? 1 - credimoData.insurancesAndFees.acquisition.firstPropertyRegistryDiscount
      : 1;
  const registryFee = input.propertyValue * input.registryRate * registryMultiplier;
  // Escritura é dispensada em financiamento bancário (contrato tem força de escritura pública).
  const deedFee = isConsortium ? input.propertyValue * input.deedRate : 0;
  const evalFee = isConsortium ? 0 : evaluationFee;
  return {
    itbi,
    evaluationFee: evalFee,
    registryFee,
    deedFee,
    total: itbi + evalFee + registryFee + deedFee,
  };
}

function createEmptyIneligibleResult(config: LoanConfig): SimulationResult {
  return {
    id: config.id,
    label: config.label,
    shortLabel: config.shortLabel,
    category: config.category,
    colorLight: config.colorLight,
    colorDark: config.colorDark,
    eligible: false,
    ineligibilityReason:
      config.ineligibilityReason ?? "Não elegível para os parâmetros informados.",
    warnings: config.initialWarnings ?? [],
    sfhQualified: config.sfhQualified,
    effectiveTermMonths: 0,
    nominalRateAnnual: config.nominalRateAnnual,
    rateLabel: config.rateLabel,
    subsidyAmount: config.subsidyAmount,
    adjustedDownPayment: 0,
    financedAmount: 0,
    initialCosts: { itbi: 0, evaluationFee: 0, registryFee: 0, deedFee: 0, total: 0 },
    totals: {
      principalPaid: 0,
      interestOrAdminPaid: 0,
      reserveFundPaid: 0,
      correctionPaid: 0,
      constructionInccAdded: 0,
      insuranceMipPaid: 0,
      insuranceDfiPaid: 0,
      adminFeePaid: 0,
      totalInstallmentsPaid: 0,
      totalPaidWithEntryAndFees: 0,
      grandTotal: 0,
    },
    firstInstallment: 0,
    lastInstallment: 0,
    maxInstallment: 0,
    avgInstallment: 0,
    incomeCommitmentPct: 0,
    cetAnnualApprox: 0,
    schedule: [],
  };
}

function simulateAmortizedLoan(input: SimulationInput, config: LoanConfig): SimulationResult {
  if (!config.eligible) {
    return createEmptyIneligibleResult(config);
  }

  const warnings: string[] = [...(config.initialWarnings ?? [])];
  const maxMonthsByAge = Math.floor((credimoData.sfh.maxAgePlusTermYears - input.age) * 12);
  let effectiveTermMonths = Math.min(input.termMonths, config.maxTermMonths);
  if (maxMonthsByAge < 60) {
    return createEmptyIneligibleResult({
      ...config,
      eligible: false,
      ineligibilityReason: `Idade (${input.age} anos) excede o limite de prazo mínimo pela regra de ${credimoData.sfh.maxAgePlusTermYears} anos.`,
    });
  }
  if (effectiveTermMonths > maxMonthsByAge) {
    warnings.push(
      `Prazo reduzido de ${effectiveTermMonths} para ${maxMonthsByAge} meses (regra idade + prazo ≤ 80,5 anos).`,
    );
    effectiveTermMonths = maxMonthsByAge;
  }

  const requestedEntry = input.downPayment + (config.sfhQualified ? input.fgtsDownPayment : 0);
  if (!config.sfhQualified && input.fgtsDownPayment > 0) {
    warnings.push("Acima do teto SFH (R$ 2,25 mi): FGTS não pode ser usado na entrada.");
  }

  let maxFinanced = input.propertyValue * config.maxLtv;
  if (config.maxCredit !== undefined && maxFinanced > config.maxCredit) {
    maxFinanced = config.maxCredit;
  }

  const minRequiredEntry = Math.max(0, input.propertyValue - config.subsidyAmount - maxFinanced);
  let adjustedDownPayment = requestedEntry;
  if (adjustedDownPayment < minRequiredEntry) {
    warnings.push(
      `Entrada ajustada ao mínimo da modalidade (${formatCurrencySimple(minRequiredEntry)}).`,
    );
    adjustedDownPayment = minRequiredEntry;
  }

  let financedAmount = Math.max(
    0,
    input.propertyValue - config.subsidyAmount - adjustedDownPayment,
  );

  // Fase de obra opcional (correção pelo INCC antes da entrega das chaves)
  let constructionInccAdded = 0;
  if (
    input.propertyType === "new" &&
    input.applyInccConstruction &&
    input.constructionMonths > 0 &&
    financedAmount > 0
  ) {
    const inccMonthly = annualEffectiveToMonthly(input.inccAnnualRate);
    const updated = financedAmount * (1 + inccMonthly) ** input.constructionMonths;
    constructionInccAdded = updated - financedAmount;
    financedAmount = updated;
    warnings.push(
      `Saldo acrescido de ${formatCurrencySimple(constructionInccAdded)} pelo INCC (${input.constructionMonths} meses de obra).`,
    );
  }

  const initialCosts = buildAcquisitionCosts(
    input,
    config.evaluationFee,
    config.sfhQualified,
    false,
  );

  const iMonthly = annualNominalToMonthly(config.nominalRateAnnual);
  const trMonthly = input.applyTr ? annualEffectiveToMonthly(input.trAnnualRate) : 0;

  let balance = financedAmount;
  let cumulativePaid = input.includeDownPaymentInTotal
    ? adjustedDownPayment + initialCosts.total
    : 0;
  let principalPaid = 0;
  let interestPaid = 0;
  let correctionPaid = 0;
  let mipPaid = 0;
  let dfiPaid = 0;
  let adminFeePaid = 0;
  let totalInstallmentsPaid = 0;
  let maxInstallment = 0;
  let firstInstallment = 0;
  let lastInstallment = 0;

  const schedule: MonthlyScheduleRow[] = [];
  const cashOutflows: number[] = [];

  for (let month = 1; month <= effectiveTermMonths; month++) {
    if (balance <= 0.01) break;

    const remainingMonths = effectiveTermMonths - month + 1;
    const ageAtMonth = input.age + Math.floor((month - 1) / 12);
    const openingBalance = balance;
    const correction = openingBalance * trMonthly;
    const correctedBalance = openingBalance + correction;
    const interest = correctedBalance * iMonthly;

    let scheduledAmortization = 0;
    if (input.amortizationSystem === "SAC") {
      scheduledAmortization = correctedBalance / remainingMonths;
    } else {
      if (iMonthly === 0) {
        scheduledAmortization = correctedBalance / remainingMonths;
      } else {
        const pmt = (correctedBalance * iMonthly) / (1 - (1 + iMonthly) ** -remainingMonths);
        scheduledAmortization = Math.max(0, pmt - interest);
      }
    }
    scheduledAmortization = Math.min(correctedBalance, scheduledAmortization);

    const mip = input.includeMip ? correctedBalance * getMipRateForAge(ageAtMonth) : 0;
    const dfi = input.includeDfi ? input.propertyValue * input.dfiMonthlyRate : 0;
    const adminFee = input.includeAdminFee ? config.adminFeeMonthly : 0;

    const installment = scheduledAmortization + interest + mip + dfi + adminFee;

    let extra = input.extraMonthlyAmortization;
    if (input.fgtsBiennialAmortization > 0 && month % 24 === 0 && config.sfhQualified) {
      extra += input.fgtsBiennialAmortization;
    }
    const maxExtra = Math.max(0, correctedBalance - scheduledAmortization);
    const appliedExtra = Math.min(extra, maxExtra);

    const closingBalance = Math.max(0, correctedBalance - scheduledAmortization - appliedExtra);
    const totalOutflow = installment + appliedExtra;

    cumulativePaid += totalOutflow;
    principalPaid += scheduledAmortization + appliedExtra;
    interestPaid += interest;
    correctionPaid += correction;
    mipPaid += mip;
    dfiPaid += dfi;
    adminFeePaid += adminFee;
    totalInstallmentsPaid += totalOutflow;

    if (month === 1) firstInstallment = installment;
    lastInstallment = installment;
    if (installment > maxInstallment) maxInstallment = installment;

    cashOutflows.push(totalOutflow);
    schedule.push({
      month,
      year: Math.ceil(month / 12),
      openingBalance,
      correction,
      amortization: scheduledAmortization,
      extraAmortization: appliedExtra,
      interestOrFee: interest,
      reserveFund: 0,
      insuranceMip: mip,
      insuranceDfi: dfi,
      adminFee,
      installment,
      totalOutflow,
      cumulativePaid,
      closingBalance,
      ageAtMonth,
    });

    balance = closingBalance;
  }

  const incomeCommitmentPct =
    input.familyIncome > 0 ? (firstInstallment / input.familyIncome) * 100 : 0;
  if (incomeCommitmentPct > 30) {
    warnings.push(
      `1ª parcela compromete ${incomeCommitmentPct.toFixed(1).replace(".", ",")}% da renda (acima do teto usual de 30%).`,
    );
  }

  const actualMonths = schedule.length;
  const avgInstallment = actualMonths > 0 ? totalInstallmentsPaid / actualMonths : 0;
  const netLoanAmount = Math.max(1, financedAmount - initialCosts.evaluationFee);
  const cetAnnualApprox = computeApproxCetAnnual(netLoanAmount, cashOutflows);
  const totalPaidWithEntryAndFees =
    adjustedDownPayment + initialCosts.total + totalInstallmentsPaid;

  return {
    id: config.id,
    label: config.label,
    shortLabel: config.shortLabel,
    category: config.category,
    colorLight: config.colorLight,
    colorDark: config.colorDark,
    eligible: true,
    warnings,
    sfhQualified: config.sfhQualified,
    effectiveTermMonths: actualMonths,
    nominalRateAnnual: config.nominalRateAnnual,
    rateLabel: config.rateLabel,
    subsidyAmount: config.subsidyAmount,
    adjustedDownPayment,
    financedAmount,
    initialCosts,
    totals: {
      principalPaid,
      interestOrAdminPaid: interestPaid,
      reserveFundPaid: 0,
      correctionPaid: correctionPaid + constructionInccAdded,
      constructionInccAdded,
      insuranceMipPaid: mipPaid,
      insuranceDfiPaid: dfiPaid,
      adminFeePaid,
      totalInstallmentsPaid,
      totalPaidWithEntryAndFees,
      grandTotal: input.includeDownPaymentInTotal
        ? totalPaidWithEntryAndFees
        : totalInstallmentsPaid,
    },
    firstInstallment,
    lastInstallment,
    maxInstallment,
    avgInstallment,
    incomeCommitmentPct,
    cetAnnualApprox,
    schedule,
  };
}

function simulateConsortium(input: SimulationInput, consortium: ConsortiumData): SimulationResult {
  const warnings: string[] = [
    "No consórcio não há data garantida para pegar as chaves (depende de sorteio ou lance).",
  ];
  const term = Math.max(60, Math.min(consortium.maxTermMonths, input.consortiumTermMonths));
  if (consortium.reserveFundTotal > 0) {
    warnings.push(
      `Fundo de reserva (${(consortium.reserveFundTotal * 100).toFixed(1).replace(".", ",")}%) pode ter saldo devolvido ao encerramento do grupo.`,
    );
  }

  const sfhQualified = input.propertyValue <= credimoData.sfh.propertyCeiling;
  const initialCosts = buildAcquisitionCosts(input, 0, sfhQualified, true);

  let letterValue = input.propertyValue;
  const totalFeeRatio = 1 + consortium.adminFeeTotal + consortium.reserveFundTotal;
  let remainingDebt = letterValue * totalFeeRatio;

  const bidAmountBase = input.propertyValue * input.consortiumBidPct;
  const bidPaidOutOfPocket = Math.max(0, bidAmountBase);
  const contemplationMonth = Math.max(1, Math.min(term, input.consortiumContemplationMonth));

  let cumulativePaid = input.includeDownPaymentInTotal ? initialCosts.total : 0;
  let principalPaid = 0;
  let adminPaid = 0;
  let reserveFundPaid = 0;
  let correctionPaid = 0;
  let insurancePaid = 0;
  let totalInstallmentsPaid = 0;
  let firstInstallment = 0;
  let lastInstallment = 0;
  let maxInstallment = 0;

  const schedule: MonthlyScheduleRow[] = [];
  const cashOutflows: number[] = [];

  for (let month = 1; month <= term; month++) {
    if (remainingDebt <= 0.01) break;

    const remainingMonths = term - month + 1;
    let correction = 0;
    if (input.applyInccConsortium && month > 1 && (month - 1) % 12 === 0) {
      const prevLetter = letterValue;
      letterValue *= 1 + input.inccAnnualRate;
      const factor = 1 + input.inccAnnualRate;
      correction = remainingDebt * input.inccAnnualRate;
      remainingDebt *= factor;
      correctionPaid += correction;
      if (month === 13 && prevLetter > 0) {
        // sanity noop kept readable
      }
    }

    const openingBalance = remainingDebt;
    // Decomposição proporcional de fundo comum, taxa adm e fundo de reserva no saldo restante
    const basePart = remainingDebt / remainingMonths;
    const fcShare = 1 / totalFeeRatio;
    const admShare = consortium.adminFeeTotal / totalFeeRatio;
    const frShare = consortium.reserveFundTotal / totalFeeRatio;

    const amortization = basePart * fcShare;
    const adminFeePart = basePart * admShare;
    const reservePart = basePart * frShare;

    const prestamista = input.includeMip ? remainingDebt * consortium.prestamistaMonthly : 0;
    const installment = basePart + prestamista;

    let appliedExtra = 0;
    if (month === contemplationMonth && bidPaidOutOfPocket > 0) {
      appliedExtra = Math.min(bidPaidOutOfPocket, Math.max(0, remainingDebt - basePart));
    }

    const closingBalance = Math.max(0, remainingDebt - basePart - appliedExtra);
    const totalOutflow = installment + appliedExtra;

    cumulativePaid += totalOutflow;
    principalPaid += amortization + appliedExtra;
    adminPaid += adminFeePart;
    reserveFundPaid += reservePart;
    insurancePaid += prestamista;
    totalInstallmentsPaid += totalOutflow;

    if (month === 1) firstInstallment = installment;
    lastInstallment = installment;
    if (installment > maxInstallment) maxInstallment = installment;

    cashOutflows.push(totalOutflow);
    schedule.push({
      month,
      year: Math.ceil(month / 12),
      openingBalance,
      correction,
      amortization,
      extraAmortization: appliedExtra,
      interestOrFee: adminFeePart,
      reserveFund: reservePart,
      insuranceMip: prestamista,
      insuranceDfi: 0,
      adminFee: 0,
      installment,
      totalOutflow,
      cumulativePaid,
      closingBalance,
      ageAtMonth: input.age + Math.floor((month - 1) / 12),
    });

    remainingDebt = closingBalance;
  }

  const incomeCommitmentPct =
    input.familyIncome > 0 ? (firstInstallment / input.familyIncome) * 100 : 0;
  if (incomeCommitmentPct > 30) {
    warnings.push(
      `1ª parcela compromete ${incomeCommitmentPct.toFixed(1).replace(".", ",")}% da renda (acima de 30%).`,
    );
  }

  const actualMonths = schedule.length;
  const avgInstallment = actualMonths > 0 ? totalInstallmentsPaid / actualMonths : 0;
  const cetAnnualApprox = computeApproxCetAnnual(input.propertyValue, cashOutflows);
  const totalPaidWithEntryAndFees = initialCosts.total + totalInstallmentsPaid;

  return {
    id: `consorcio-${consortium.id}`,
    label: `Consórcio ${consortium.label}`,
    shortLabel: consortium.shortLabel,
    category: "consortium",
    colorLight: consortium.colorLight,
    colorDark: consortium.colorDark,
    eligible: true,
    warnings,
    sfhQualified,
    effectiveTermMonths: actualMonths,
    nominalRateAnnual: consortium.adminFeeTotal + consortium.reserveFundTotal,
    rateLabel: `${((consortium.adminFeeTotal + consortium.reserveFundTotal) * 100)
      .toFixed(1)
      .replace(".", ",")}% total${input.applyInccConsortium ? " + INCC" : ""}`,
    subsidyAmount: 0,
    adjustedDownPayment: bidPaidOutOfPocket,
    financedAmount: input.propertyValue,
    initialCosts,
    totals: {
      principalPaid,
      interestOrAdminPaid: adminPaid,
      reserveFundPaid,
      correctionPaid,
      constructionInccAdded: 0,
      insuranceMipPaid: insurancePaid,
      insuranceDfiPaid: 0,
      adminFeePaid: 0,
      totalInstallmentsPaid,
      totalPaidWithEntryAndFees,
      grandTotal: input.includeDownPaymentInTotal
        ? totalPaidWithEntryAndFees
        : totalInstallmentsPaid,
    },
    firstInstallment,
    lastInstallment,
    maxInstallment,
    avgInstallment,
    incomeCommitmentPct,
    cetAnnualApprox,
    schedule,
  };
}

function formatCurrencySimple(value: number): string {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  });
}

function buildMcmvResult(input: SimulationInput): SimulationResult {
  const resolved = resolveMcmvTier(input.familyIncome, input.region, input.isCotista);
  if (!resolved) {
    return createEmptyIneligibleResult({
      id: "mcmv",
      label: "Minha Casa, Minha Vida",
      shortLabel: "MCMV",
      category: "mcmv",
      colorLight: "#047857",
      colorDark: "#34D399",
      nominalRateAnnual: 0,
      rateLabel: "—",
      maxLtv: 0.8,
      maxTermMonths: credimoData.mcmv.maxTermMonths,
      evaluationFee: credimoData.mcmv.evaluationFee,
      adminFeeMonthly: credimoData.mcmv.adminFeeMonthly,
      subsidyAmount: 0,
      sfhQualified: true,
      eligible: false,
      ineligibilityReason: "Renda familiar bruta acima do teto da Faixa 4 (R$ 13.000/mês).",
    });
  }

  const { tier, nominalRateAnnual, subTierLabel } = resolved;
  const cityCap = credimoData.mcmv.cityCaps[input.citySize].capFaixa1e2;
  const propertyCap = tier.usesCityCap ? cityCap : tier.nationalPropertyCap;
  const eligible = input.propertyValue <= propertyCap;
  const subsidy = eligible ? estimateMcmvSubsidy(tier, input.familyIncome, input.region) : 0;
  const warnings: string[] = [];
  if (subsidy > 0) {
    warnings.push(
      `Inclui subsídio estimado de ${formatCurrencySimple(subsidy)} (sujeito às regras do FGTS no município).`,
    );
  }
  if (!input.firstPropertySfh && eligible) {
    warnings.push("MCMV exige não possuir outro imóvel residencial nem financiamento SFH ativo.");
  }

  const rateText = `${(nominalRateAnnual * 100).toFixed(2).replace(".", ",")}% a.a.${input.applyTr ? " + TR" : ""}`;

  return simulateAmortizedLoan(input, {
    id: "mcmv",
    label: `MCMV ${tier.code}${subTierLabel ? ` (${subTierLabel})` : ""}`,
    shortLabel: `MCMV ${tier.code}`,
    category: "mcmv",
    colorLight: tier.colorLight,
    colorDark: tier.colorDark,
    nominalRateAnnual,
    rateLabel: rateText,
    maxLtv:
      input.amortizationSystem === "SAC"
        ? credimoData.mcmv.defaultLtvSac
        : credimoData.mcmv.defaultLtvPrice,
    maxTermMonths: credimoData.mcmv.maxTermMonths,
    evaluationFee: credimoData.mcmv.evaluationFee,
    adminFeeMonthly: credimoData.mcmv.adminFeeMonthly,
    subsidyAmount: subsidy,
    sfhQualified: true,
    eligible,
    ineligibilityReason: eligible
      ? undefined
      : `Valor do imóvel acima do teto da ${tier.code} (${formatCurrencySimple(propertyCap)}).`,
    initialWarnings: warnings,
  });
}

function buildProCotistaResult(input: SimulationInput): SimulationResult {
  const pc = credimoData.proCotista;
  const isNew = input.propertyType === "new";
  const maxLtv = isNew
    ? input.amortizationSystem === "SAC"
      ? pc.ltvNewSac
      : pc.ltvNewPrice
    : input.amortizationSystem === "SAC"
      ? pc.ltvUsedSac
      : pc.ltvUsedPrice;

  let eligible = true;
  let reason: string | undefined;

  if (!input.isCotista) {
    eligible = false;
    reason = "Exige mínimo de 36 meses de trabalho sob regime FGTS.";
  } else if (input.propertyValue > pc.propertyCeiling) {
    eligible = false;
    reason = `Imóvel acima do teto do Pró-Cotista (${formatCurrencySimple(pc.propertyCeiling)}).`;
  } else if (!isNew && input.familyIncome > pc.maxIncomeUsed) {
    eligible = false;
    reason = `Imóvel usado no Pró-Cotista exige renda de até ${formatCurrencySimple(pc.maxIncomeUsed)}.`;
  }

  return simulateAmortizedLoan(input, {
    id: pc.id,
    label: pc.label,
    shortLabel: pc.shortLabel,
    category: "procotista",
    colorLight: pc.colorLight,
    colorDark: pc.colorDark,
    nominalRateAnnual: pc.nominalRateAnnual,
    rateLabel: `${(pc.nominalRateAnnual * 100).toFixed(2).replace(".", ",")}% a.a.${input.applyTr ? " + TR" : ""}`,
    maxLtv,
    maxCredit: isNew ? pc.maxCreditNew : undefined,
    maxTermMonths: pc.maxTermMonths,
    evaluationFee: pc.evaluationFee,
    adminFeeMonthly: pc.adminFeeMonthly,
    subsidyAmount: 0,
    sfhQualified: true,
    eligible,
    ineligibilityReason: reason,
  });
}

function buildBankResult(input: SimulationInput, bank: BankData): SimulationResult {
  const sfhQualified = input.propertyValue <= credimoData.sfh.propertyCeiling;
  const warnings: string[] = [];
  if (!sfhQualified) {
    warnings.push(
      "Enquadrado no SFI (acima de R$ 2,25 mi): sem uso de FGTS e sem desconto de 50% no registro.",
    );
  }
  return simulateAmortizedLoan(input, {
    id: bank.id,
    label: bank.label,
    shortLabel: bank.shortLabel,
    category: "bank",
    colorLight: bank.colorLight,
    colorDark: bank.colorDark,
    nominalRateAnnual: bank.nominalRateAnnual,
    rateLabel: `${(bank.nominalRateAnnual * 100).toFixed(2).replace(".", ",")}% a.a.${input.applyTr ? " + TR" : ""}`,
    maxLtv: input.amortizationSystem === "SAC" ? bank.ltvSac : bank.ltvPrice,
    maxTermMonths: bank.maxTermMonths,
    evaluationFee: bank.evaluationFee,
    adminFeeMonthly: bank.adminFeeMonthly,
    subsidyAmount: 0,
    sfhQualified,
    eligible: true,
    initialWarnings: warnings,
  });
}

export function runAllSimulations(input: SimulationInput): SimulationResult[] {
  const results: SimulationResult[] = [];
  results.push(buildMcmvResult(input));
  results.push(buildProCotistaResult(input));

  for (const bank of BANKS) {
    results.push(buildBankResult(input, bank));
  }

  if (input.includeCustomBank) {
    results.push(
      buildBankResult(input, {
        id: "custom-bank",
        label: "Taxa Personalizada",
        shortLabel: "Personalizado",
        nominalRateAnnual: input.customBankRateAnnual,
        ltvSac: 0.8,
        ltvPrice: 0.7,
        maxTermMonths: 420,
        evaluationFee: 1800,
        adminFeeMonthly: 25,
        colorLight: "#0E7490",
        colorDark: "#22D3EE",
        notes: "Cenário customizado definido pelo usuário.",
        sourceIds: [],
      }),
    );
  }

  const consortium = CONSORTIUMS.find((c) => c.id === input.consortiumId) ?? CONSORTIUMS[0];
  if (consortium) {
    results.push(simulateConsortium(input, consortium));
  }

  return results;
}

export function getSelicIrBracket(termMonths: number): { rate: number; label: string } {
  const matched =
    SELIC_DATA.irBrackets.find((b) => termMonths <= b.maxMonths) ??
    SELIC_DATA.irBrackets[SELIC_DATA.irBrackets.length - 1];
  return matched
    ? { rate: matched.rate, label: matched.label }
    : { rate: 0.15, label: "Acima de 720 dias (15,0%)" };
}

export function resolveSelicDeductModality(
  results: SimulationResult[],
  modalityId: string,
): SimulationResult | undefined {
  const eligible = results.filter((r) => r.eligible);
  if (eligible.length === 0) return undefined;
  if (modalityId && modalityId !== "__lowest__") {
    const found = eligible.find((r) => r.id === modalityId);
    if (found) return found;
  }
  return [...eligible].sort((a, b) => a.firstInstallment - b.firstInstallment)[0];
}

export function simulateSelicInvestment(
  input: SimulationInput,
  deductModality?: SimulationResult,
): SelicSimulationResult {
  const termMonths = Math.max(1, Math.floor(input.termMonths));
  const initialAmount = Math.max(0, input.selicInitialAmount);
  const monthlyContribution = Math.max(0, input.selicMonthlyContribution);
  const annualRate = Math.max(0, input.selicAnnualRate);
  const effectiveMonthlyRate = annualEffectiveToMonthly(annualRate);
  const bracket = getSelicIrBracket(termMonths);
  const irRate = input.selicApplyIr ? bracket.rate : 0;
  const deductActive = input.selicDeductInstallment && Boolean(deductModality);

  let grossBalance = initialAmount;
  let prevDisplayBalance = initialAmount;
  let cumulativeContributed = initialAmount;
  let cumulativePlannedContributed = initialAmount;
  let cumulativeDeducted = 0;
  let cumulativeWithdrawn = 0;
  let cumulativeGrossYield = 0;

  const schedule: SelicMonthlyRow[] = [];

  for (let month = 1; month <= termMonths; month++) {
    const openingGrossBalance = grossBalance;
    const openingBalance = prevDisplayBalance;
    const grossMonthlyYield = openingGrossBalance * effectiveMonthlyRate;
    const netMonthlyYield = grossMonthlyYield * (1 - irRate);
    const monthlyYield = input.selicApplyIr ? netMonthlyYield : grossMonthlyYield;

    const installmentToDeduct = deductActive
      ? (deductModality?.schedule[month - 1]?.installment ?? 0)
      : 0;
    const rawNetContribution = monthlyContribution - installmentToDeduct;

    let effectiveContribution = Math.max(0, rawNetContribution);
    let withdrawal = 0;
    if (deductActive && rawNetContribution < 0 && input.selicAllowWithdrawal) {
      const needed = -rawNetContribution;
      const availableGross = Math.max(0, openingGrossBalance + grossMonthlyYield);
      const availableNet = Math.max(0, openingBalance + netMonthlyYield);
      withdrawal = Math.min(needed, input.selicApplyIr ? availableNet : availableGross);
    }
    if (!deductActive) {
      effectiveContribution = monthlyContribution;
    }

    cumulativeGrossYield += grossMonthlyYield;

    const preWithdrawalGross = openingGrossBalance + grossMonthlyYield + effectiveContribution;

    const cumulativeIr = cumulativeGrossYield * irRate;
    const cumulativeNetYield = cumulativeGrossYield - cumulativeIr;
    const cumulativeYield = input.selicApplyIr ? cumulativeNetYield : cumulativeGrossYield;

    cumulativePlannedContributed += monthlyContribution;
    cumulativeDeducted += installmentToDeduct;
    cumulativeWithdrawn += withdrawal;
    cumulativeContributed = Math.max(0, cumulativeContributed + effectiveContribution - withdrawal);

    grossBalance = Math.max(0, preWithdrawalGross - withdrawal);
    // Fecha exatamente: Saldo Inicial (exibido) + Aporte Líq. - Saque + Rende no Mês = Saldo Final (exibido)
    const netBalance = Math.max(
      0,
      openingBalance + effectiveContribution - withdrawal + netMonthlyYield,
    );
    const balance = input.selicApplyIr ? netBalance : grossBalance;
    prevDisplayBalance = balance;

    schedule.push({
      month,
      year: Math.ceil(month / 12),
      openingGrossBalance,
      openingBalance,
      plannedContribution: monthlyContribution,
      deductedInstallment: installmentToDeduct,
      contribution: effectiveContribution,
      withdrawal,
      grossMonthlyYield,
      netMonthlyYield,
      monthlyYield,
      cumulativeContributed,
      cumulativeDeducted,
      cumulativeWithdrawn,
      cumulativeGrossYield,
      cumulativeIr,
      cumulativeNetYield,
      cumulativeYield,
      grossBalance,
      netBalance,
      balance,
    });
  }

  const totalIr = cumulativeGrossYield * irRate;
  const totalNetYield = cumulativeGrossYield - totalIr;
  const totalYield = input.selicApplyIr ? totalNetYield : cumulativeGrossYield;
  const finalNetBalance = schedule[schedule.length - 1]?.netBalance ?? initialAmount;
  const finalBalance = input.selicApplyIr ? finalNetBalance : grossBalance;
  const firstMonthYield = schedule[0]?.monthlyYield ?? 0;
  const lastMonthYield = schedule[schedule.length - 1]?.monthlyYield ?? 0;
  const avgMonthlyYield = termMonths > 0 ? totalYield / termMonths : 0;

  return {
    enabled: input.selicEnabled,
    annualRate,
    effectiveMonthlyRate,
    irApplied: input.selicApplyIr,
    irRate,
    irLabel: input.selicApplyIr ? bracket.label : "Sem desconto de IR (bruto)",
    termMonths,
    initialAmount,
    monthlyContribution,
    deductInstallmentEnabled: deductActive,
    deductModalityId: deductActive ? deductModality?.id : undefined,
    deductModalityLabel: deductActive ? deductModality?.shortLabel : undefined,
    allowWithdrawal: input.selicAllowWithdrawal,
    totalDeducted: cumulativeDeducted,
    totalWithdrawn: cumulativeWithdrawn,
    totalPlannedContributed: cumulativePlannedContributed,
    totalContributed: cumulativeContributed,
    totalGrossYield: cumulativeGrossYield,
    totalIr,
    totalNetYield,
    totalYield,
    finalGrossBalance: grossBalance,
    finalNetBalance,
    finalBalance,
    firstMonthYield,
    lastMonthYield,
    avgMonthlyYield,
    schedule,
  };
}

export function getDefaultSimulationInput(): SimulationInput {
  return {
    propertyValue: 380000,
    downPayment: 76000,
    fgtsDownPayment: 0,
    familyIncome: 9500,
    termMonths: 360,
    age: 32,
    region: "sudeste",
    citySize: "metropolis",
    propertyType: "new",
    isCotista: true,
    firstPropertySfh: true,
    amortizationSystem: "SAC",
    applyTr: true,
    trAnnualRate: credimoData.indexes.tr.defaultProjectedAnnual,
    applyInccConstruction: false,
    constructionMonths: 0,
    applyInccConsortium: true,
    inccAnnualRate: credimoData.indexes.incc.defaultProjectedAnnual,
    includeMip: true,
    includeDfi: true,
    includeAdminFee: true,
    includeAcquisitionCosts: true,
    itbiRate: credimoData.insurancesAndFees.acquisition.defaultItbiRate,
    registryRate: credimoData.insurancesAndFees.acquisition.defaultRegistryRate,
    deedRate: credimoData.insurancesAndFees.acquisition.defaultDeedRateNoFinancing,
    dfiMonthlyRate: credimoData.insurancesAndFees.dfi.defaultMonthlyRate,
    extraMonthlyAmortization: 0,
    fgtsBiennialAmortization: 0,
    consortiumId: "rodobens",
    consortiumTermMonths: 200,
    consortiumBidPct: 0.2,
    consortiumContemplationMonth: 36,
    includeDownPaymentInTotal: true,
    customBankRateAnnual: 0.0999,
    includeCustomBank: false,
    selicEnabled: true,
    selicAnnualRate: SELIC_DATA.defaultAnnualRate,
    selicInitialAmount: 76000,
    selicMonthlyContribution: 1000,
    selicApplyIr: true,
    selicDeductInstallment: false,
    selicDeductModalityId: "__lowest__",
    selicAllowWithdrawal: false,
  };
}
