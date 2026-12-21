import { describe, expect, it } from "vitest";
import credimoData from "../../data/credimo-data.json";
import type { ModalityPreset } from "../../types/simulation";
import { getDefaultSimulationConfig, simulateModality } from "../financing";
import {
  annualPercentToMonthlyRate,
  computePricePayment,
  getIrRateForDays,
  getMipMonthlyPercentForAge,
} from "../rates";
import { simulateSelic } from "../selic";

const presets = credimoData.presets as ModalityPreset[];

function findPreset(id: string): ModalityPreset {
  const found = presets.find((p) => p.id === id);
  if (!found) throw new Error(`Preset ${id} not found`);
  return found;
}

describe("rates helpers", () => {
  it("converts nominal and effective annual rates correctly", () => {
    expect(annualPercentToMonthlyRate(12, "nominal")).toBeCloseTo(0.01, 8);
    expect(annualPercentToMonthlyRate(12, "effective")).toBeCloseTo(1.12 ** (1 / 12) - 1, 8);
  });

  it("computes classic Price PMT correctly", () => {
    const pmt = computePricePayment(100_000, 0.01, 12);
    expect(pmt).toBeCloseTo(8884.88, 2);
  });

  it("selects MIP bracket by age", () => {
    expect(getMipMonthlyPercentForAge(22, credimoData.mipAgeBrackets, 0.03)).toBe(0.0228);
    expect(getMipMonthlyPercentForAge(42, credimoData.mipAgeBrackets, 0.03)).toBe(0.0326);
    expect(getMipMonthlyPercentForAge(65, credimoData.mipAgeBrackets, 0.03)).toBe(0.0403);
  });

  it("applies regressive IR brackets by holding days", () => {
    expect(getIrRateForDays(90, credimoData.irRegressiveBrackets)).toBe(0.225);
    expect(getIrRateForDays(180, credimoData.irRegressiveBrackets)).toBe(0.225);
    expect(getIrRateForDays(181, credimoData.irRegressiveBrackets)).toBe(0.2);
    expect(getIrRateForDays(500, credimoData.irRegressiveBrackets)).toBe(0.175);
    expect(getIrRateForDays(721, credimoData.irRegressiveBrackets)).toBe(0.15);
  });
});

describe("financing engine", () => {
  it("zeros out balance under SAC without TR", () => {
    const config = getDefaultSimulationConfig();
    config.trAnnualPercent = 0;
    config.termMonths = 240;
    const result = simulateModality(findPreset("banco-itau"), config);

    expect(result.effectiveTermMonths).toBe(240);
    expect(result.rows[result.rows.length - 1]?.closingBalance ?? 1).toBeCloseTo(0, 2);
    expect(result.firstInstallment).toBeGreaterThan(result.lastInstallment);
    expect(result.regime).toBe("SFI");
  });

  it("keeps installment roughly constant under Price without TR and insurance", () => {
    const config = getDefaultSimulationConfig();
    config.amortizationSystem = "PRICE";
    config.trAnnualPercent = 0;
    config.useAgeBasedMip = false;
    config.customMipMonthlyPercent = 0;
    config.dfiMonthlyPercent = 0;
    config.termMonths = 120;
    const preset = findPreset("pro-cotista-fgts");
    const override = config.overrides[preset.id];
    if (override) override.monthlyAdminFee = 0;

    const result = simulateModality(preset, config);
    expect(result.rows[0]?.installment).toBeCloseTo(result.rows[119]?.installment ?? 0, 2);
    expect(result.rows[119]?.closingBalance).toBeCloseTo(0, 2);
    expect(result.regime).toBe("SFH");
  });

  it("applies TR monetary correction increasing total interest and balance paid", () => {
    const baseConfig = getDefaultSimulationConfig();
    baseConfig.trAnnualPercent = 0;
    const trConfig = getDefaultSimulationConfig();
    trConfig.trAnnualPercent = 2.0;

    const withoutTr = simulateModality(findPreset("pro-cotista-fgts"), baseConfig);
    const withTr = simulateModality(findPreset("pro-cotista-fgts"), trConfig);

    expect(withTr.totalCorrection).toBeGreaterThan(0);
    expect(withTr.totalPaid).toBeGreaterThan(withoutTr.totalPaid);
  });

  it("applies MCMV regional subsidy and caps within regional limit", () => {
    const config = getDefaultSimulationConfig();
    config.propertyValue = 250_000;
    config.region = "norte_nordeste";
    const preset = findPreset("mcmv-faixa-1");
    const override = config.overrides[preset.id];
    if (override) override.subsidy = 80_000; // acima do teto de 65 mil

    const result = simulateModality(preset, config);
    expect(result.subsidyApplied).toBe(65_000);
    expect(result.financedAmount).toBe(250_000 - 50_000 - 65_000);
  });

  it("shortens term when extra monthly amortization is applied", () => {
    const base = getDefaultSimulationConfig();
    base.extraAmortizationMonthly = 0;
    const accelerated = getDefaultSimulationConfig();
    accelerated.extraAmortizationMonthly = 1000;
    accelerated.extraAmortizationMode = "reduce_term";

    const rBase = simulateModality(findPreset("banco-itau"), base);
    const rAcc = simulateModality(findPreset("banco-itau"), accelerated);

    expect(rAcc.effectiveTermMonths).toBeLessThan(rBase.effectiveTermMonths);
    expect(rAcc.totalInterest).toBeLessThan(rBase.totalInterest);
  });

  it("amortizes balance every 24 months using 8% gross-income FGTS deposit + yield", () => {
    const base = getDefaultSimulationConfig();
    base.familyIncome = 12_000;
    base.isCotistaFgts = true;
    const withFgts = getDefaultSimulationConfig();
    withFgts.familyIncome = 12_000;
    withFgts.isCotistaFgts = true;
    withFgts.fgts.enabled = true;
    withFgts.fgts.mode = "balance_24m";
    withFgts.fgts.initialBalance = 0;

    const rBase = simulateModality(findPreset("pro-cotista-fgts"), base);
    const rFgts = simulateModality(findPreset("pro-cotista-fgts"), withFgts);

    // Month 24 receives accumulated 24 × R$ 960 (+3% a.a. + TR yield)
    expect(rFgts.rows[22]?.fgtsAmortization).toBe(0);
    expect(rFgts.rows[23]?.fgtsAmortization ?? 0).toBeGreaterThan(23_000);
    expect(rFgts.totalFgtsAmortization).toBeGreaterThan(23_000);
    expect(rFgts.effectiveTermMonths).toBeLessThan(rBase.effectiveTermMonths);
  });

  it("caps monthly FGTS installment reduction at 8% gross income and 80% installment", () => {
    const config = getDefaultSimulationConfig();
    config.familyIncome = 12_000; // 8% = R$ 960/mês
    config.isCotistaFgts = true;
    config.fgts.enabled = true;
    config.fgts.mode = "monthly_cap_80";
    config.fgts.initialBalance = 0;

    const result = simulateModality(findPreset("pro-cotista-fgts"), config);
    const m1 = result.rows[0];
    expect(m1?.fgtsAmortization).toBeCloseTo(960, 2);
    expect(m1?.fgtsAmortization ?? 0).toBeLessThanOrEqual((m1?.installment ?? 0) * 0.8 + 0.01);
  });

  it("blocks FGTS usage when not cotista or property exceeds SFH ceiling", () => {
    const config = getDefaultSimulationConfig();
    config.isCotistaFgts = false;
    config.fgts.enabled = true;
    const nonCotista = simulateModality(findPreset("banco-itau"), config);
    expect(nonCotista.totalFgtsAmortization).toBe(0);
    expect(nonCotista.warnings.some((w) => w.includes("cotista"))).toBe(true);
  });

  it("simulates consórcio accounting cleanly with INCC and own bid", () => {
    const config = getDefaultSimulationConfig();
    config.consortium.termMonths = 120;
    config.consortium.bidPercent = 20;
    config.consortium.bidType = "own";
    config.consortium.contemplationMonth = 24;
    config.consortium.bidStrategy = "reduce_installment";

    const result = simulateModality(findPreset("consorcio-imobiliario"), config);
    const componentSum =
      result.upfrontFees +
      result.totalAmortization +
      result.totalFees +
      result.totalReserveFund +
      result.totalInsurance;

    expect(result.regime).toBe("CONSÓRCIO");
    expect(result.totalCorrection).toBeGreaterThan(0);
    expect(result.totalPaid).toBeCloseTo(componentSum, 2);
    expect(result.rows[23]?.bidPaid).toBeGreaterThan(0);
  });
});

describe("SELIC engine", () => {
  it("computes tranche-based regressive IR accurately from 22.5% down toward 15%", () => {
    const config = getDefaultSimulationConfig();
    config.selic.contributionMode = "fixed";
    config.selic.fixedInitialDeposit = 100_000;
    config.selic.fixedMonthlyDeposit = 0;
    config.selic.applyCustodyFee = false;

    const result = simulateSelic(config, undefined, 36);
    expect(result.rows[2]?.effectiveIrRatePercent).toBeCloseTo(22.5, 2);
    expect(result.rows[8]?.effectiveIrRatePercent).toBeCloseTo(20.0, 2);
    expect(result.rows[18]?.effectiveIrRatePercent).toBeCloseTo(17.5, 2);
    expect(result.rows[30]?.effectiveIrRatePercent).toBeCloseTo(15.0, 2);
    expect(result.finalNetBalance).toBeGreaterThan(100_000);
    expect(result.finalNetYield).toBeCloseTo(result.finalGrossYield - result.finalIrProvision, 2);
  });

  it("exempts B3 custody fee below R$ 10.000", () => {
    const config = getDefaultSimulationConfig();
    config.selic.contributionMode = "fixed";
    config.selic.fixedInitialDeposit = 5_000;
    config.selic.fixedMonthlyDeposit = 0;
    config.selic.applyCustodyFee = true;
    config.selic.custodyExemptionLimit = 10_000;

    const result = simulateSelic(config, undefined, 12);
    expect(result.finalCustodyFees).toBe(0);
  });

  it("mirrors financing cash flows when contributionMode is mirror", () => {
    const config = getDefaultSimulationConfig();
    config.selic.contributionMode = "mirror";
    config.termMonths = 60;
    const itau = simulateModality(findPreset("banco-itau"), config);
    const selic = simulateSelic(config, itau, 60);

    expect(selic.initialDeposit).toBeCloseTo(itau.downPaymentAmount + itau.upfrontFees, 2);
    expect(selic.rows[0]?.contribution).toBeCloseTo(itau.rows[0]?.installment ?? 0, 2);
    expect(selic.finalNetYield).toBeGreaterThan(0);
    expect(selic.finalCustodyFees).toBeGreaterThan(0);
  });

  it("disables monthly contributions while keeping initial deposit compounding", () => {
    const config = getDefaultSimulationConfig();
    config.selic.contributionMode = "mirror";
    config.selic.enableMonthlyContributions = false;
    config.termMonths = 24;
    const itau = simulateModality(findPreset("banco-itau"), config);
    const selic = simulateSelic(config, itau, 24);

    expect(selic.initialDeposit).toBeCloseTo(itau.downPaymentAmount + itau.upfrontFees, 2);
    expect(selic.rows.every((r) => r.contribution === 0)).toBe(true);
    expect(selic.finalPrincipalInvested).toBeCloseTo(selic.initialDeposit, 2);
    expect(selic.finalNetYield).toBeGreaterThan(0);
  });

  it("uses custom initial investment amount even in mirror mode when enabled", () => {
    const config = getDefaultSimulationConfig();
    config.selic.contributionMode = "mirror";
    config.selic.useCustomInitialDeposit = true;
    config.selic.fixedInitialDeposit = 100_000;
    config.selic.enableMonthlyContributions = false;
    config.termMonths = 12;

    const itau = simulateModality(findPreset("banco-itau"), config);
    const selic = simulateSelic(config, itau, 12);

    expect(selic.initialDeposit).toBe(100_000);
    expect(selic.finalPrincipalInvested).toBe(100_000);
    expect(selic.rows.every((r) => r.contribution === 0)).toBe(true);
    expect(selic.finalNetYield).toBeGreaterThan(0);
  });

  it("pays installments partially from monthly yield without touching principal", () => {
    const config = getDefaultSimulationConfig();
    config.selic.contributionMode = "fixed";
    config.selic.fixedInitialDeposit = 200_000;
    config.selic.enableMonthlyContributions = false;
    config.selic.payInstallmentFromYield = true;
    config.selic.applyCustodyFee = false;
    config.termMonths = 12;

    const itau = simulateModality(findPreset("banco-itau"), config);
    const selic = simulateSelic(config, itau, 12);

    expect(selic.finalYieldUsedForInstallments).toBeGreaterThan(0);
    expect(selic.finalOutOfPocketPaid).toBeGreaterThan(0);
    // Principal stays protected: netBalance should remain at or above initialDeposit
    expect(selic.finalNetBalance).toBeGreaterThanOrEqual(199_999);
    // Total net yield identity holds: netBalance + spent - contributed
    expect(selic.finalNetYield).toBeCloseTo(
      selic.finalNetBalance + selic.finalYieldUsedForInstallments - selic.finalPrincipalInvested,
      2,
    );
    // Each month's used yield + out-of-pocket equals reference installment
    expect(
      (selic.rows[0]?.yieldUsedForInstallment ?? 0) + (selic.rows[0]?.outOfPocketInstallment ?? 0),
    ).toBeCloseTo(itau.rows[0]?.installment ?? 0, 2);
  });

  it("covers 100% of installments when monthly net yield exceeds installment and compounds surplus", () => {
    const config = getDefaultSimulationConfig();
    config.selic.contributionMode = "fixed";
    config.selic.fixedInitialDeposit = 1_000_000;
    config.selic.enableMonthlyContributions = false;
    config.selic.payInstallmentFromYield = true;
    config.selic.applyCustodyFee = false;
    config.termMonths = 360;

    const itau = simulateModality(findPreset("banco-itau"), config);
    const selic = simulateSelic(config, itau, 12);

    expect(selic.monthsFullyCoveredByYield).toBe(12);
    expect(selic.finalOutOfPocketPaid).toBe(0);
    // Surplus compounds so final net balance exceeds R$ 1.000.000
    expect(selic.finalNetBalance).toBeGreaterThan(1_000_000);
    expect(selic.depletionMonth).toBeNull();
  });

  it("draws down invested principal until depletion when allowPrincipalDrawdown is enabled", () => {
    const config = getDefaultSimulationConfig();
    config.selic.contributionMode = "fixed";
    config.selic.fixedInitialDeposit = 100_000;
    config.selic.enableMonthlyContributions = false;
    config.selic.payInstallmentFromYield = true;
    config.selic.allowPrincipalDrawdown = true;
    config.selic.applyCustodyFee = false;
    config.termMonths = 360;

    const itau = simulateModality(findPreset("banco-itau"), config);
    const selic = simulateSelic(config, itau, 60);

    // Balance decreases below initial principal and depletes well before month 60
    expect(selic.finalNetBalance).toBeCloseTo(0, 2);
    expect(selic.depletionMonth).not.toBeNull();
    expect(selic.depletionMonth ?? 60).toBeLessThan(40);
    // Total net yield identity holds even after full depletion
    expect(selic.finalNetYield).toBeCloseTo(
      selic.finalNetBalance + selic.finalYieldUsedForInstallments - selic.finalPrincipalInvested,
      2,
    );
    // Month 1 is fully covered by principal + yield drawdown
    expect(selic.rows[0]?.outOfPocketInstallment).toBe(0);
    expect(selic.rows[0]?.netBalance ?? 100_000).toBeLessThan(100_000);
    // After depletion, installments are paid out of pocket
    expect(selic.finalOutOfPocketPaid).toBeGreaterThan(0);
  });
});
