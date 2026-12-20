import { describe, expect, it } from "vitest";
import { credimoData } from "./data.ts";
import {
  annualEffectiveToMonthly,
  annualNominalToMonthly,
  computeApproxCetAnnual,
  estimateMcmvSubsidy,
  getDefaultSimulationInput,
  getMipRateForAge,
  getSelicIrBracket,
  resolveMcmvTier,
  resolveSelicDeductModality,
  runAllSimulations,
  simulateSelicInvestment,
} from "./engine.ts";

describe("credimo-data.json integrity", () => {
  it("contains sources and unique source IDs referenced by sections", () => {
    const ids = new Set(credimoData.sources.map((s) => s.id));
    expect(ids.size).toBe(credimoData.sources.length);
    for (const id of credimoData.mcmv.sourceIds) expect(ids.has(id)).toBe(true);
    for (const id of credimoData.proCotista.sourceIds) expect(ids.has(id)).toBe(true);
    for (const bank of credimoData.banks) {
      for (const id of bank.sourceIds) expect(ids.has(id)).toBe(true);
    }
    for (const c of credimoData.consortiums) {
      for (const id of c.sourceIds) expect(ids.has(id)).toBe(true);
    }
    for (const id of credimoData.indexes.selic.sourceIds) expect(ids.has(id)).toBe(true);
  });
});

describe("financial helpers", () => {
  it("converts annual effective and nominal rates properly", () => {
    const monthlyEff = annualEffectiveToMonthly(0.12682503);
    expect(monthlyEff).toBeCloseTo(0.01, 5);
    expect(annualNominalToMonthly(0.12)).toBeCloseTo(0.01, 8);
  });

  it("returns increasing MIP rate by age band", () => {
    expect(getMipRateForAge(25)).toBeLessThan(getMipRateForAge(42));
    expect(getMipRateForAge(42)).toBeLessThan(getMipRateForAge(60));
    expect(getMipRateForAge(60)).toBeLessThan(getMipRateForAge(70));
  });

  it("computes approximate CET close to nominal rate for simple loan without fees", () => {
    const loan = 100000;
    const i = 0.01;
    const n = 120;
    const pmt = (loan * i) / (1 - (1 + i) ** -n);
    const cet = computeApproxCetAnnual(loan, Array(n).fill(pmt));
    expect(cet).toBeCloseTo((1 + i) ** 12 - 1, 3);
  });
});

describe("MCMV eligibility and subsidy", () => {
  it("matches Faixa 1, 2, 3 (subtiers) and 4 correctly", () => {
    expect(resolveMcmvTier(2500, "norte", true)?.tier.id).toBe("mcmv-f1");
    expect(resolveMcmvTier(4500, "sudeste", true)?.tier.id).toBe("mcmv-f2");
    expect(resolveMcmvTier(7000, "sul", true)?.nominalRateAnnual).toBe(0.07);
    expect(resolveMcmvTier(9000, "sul", true)?.nominalRateAnnual).toBe(0.0766);
    expect(resolveMcmvTier(11000, "sul", true)?.nominalRateAnnual).toBe(0.09);
    expect(resolveMcmvTier(12500, "sul", true)?.nominalRateAnnual).toBe(0.1);
    expect(resolveMcmvTier(15000, "sul", true)).toBeNull();
  });

  it("gives higher max subsidy in Norte than Sudeste for Faixa 1", () => {
    const tier = credimoData.mcmv.tiers[0];
    if (!tier) throw new Error("Missing tier 1");
    expect(estimateMcmvSubsidy(tier, 1500, "norte")).toBe(65000);
    expect(estimateMcmvSubsidy(tier, 1500, "sudeste")).toBe(55000);
    expect(estimateMcmvSubsidy(tier, 5000, "sudeste")).toBe(0);
  });
});

describe("runAllSimulations", () => {
  it("simulates MCMV, Pro-Cotista, banks and consortium with valid schedules", () => {
    const input = getDefaultSimulationInput();
    const results = runAllSimulations(input);

    const mcmv = results.find((r) => r.id === "mcmv");
    const proCotista = results.find((r) => r.id === "procotista-fgts");
    const caixa = results.find((r) => r.id === "caixa-sbpe");
    const bradesco = results.find((r) => r.id === "bradesco");
    const consortium = results.find((r) => r.category === "consortium");

    expect(mcmv?.eligible).toBe(true);
    expect(proCotista?.eligible).toBe(true);
    expect(caixa?.eligible).toBe(true);
    expect(bradesco?.eligible).toBe(true);
    expect(consortium?.eligible).toBe(true);

    // Lower interest rate should yield lower total paid than higher interest rate bank
    if (caixa && bradesco && mcmv) {
      expect(mcmv.totals.totalInstallmentsPaid).toBeLessThan(caixa.totals.totalInstallmentsPaid);
      expect(caixa.totals.totalInstallmentsPaid).toBeLessThan(
        bradesco.totals.totalInstallmentsPaid,
      );
    }

    // SAC first installment should be larger than last installment (with low TR)
    if (caixa) {
      expect(caixa.firstInstallment).toBeGreaterThan(caixa.lastInstallment);
      const lastRow = caixa.schedule[caixa.schedule.length - 1];
      expect(lastRow?.closingBalance ?? 1).toBeLessThan(1);
    }
  });

  it("marks Pro-Cotista ineligible when not cotista and marks MCMV ineligible above R$ 600k", () => {
    const base = getDefaultSimulationInput();
    const results = runAllSimulations({
      ...base,
      isCotista: false,
      propertyValue: 750000,
      downPayment: 150000,
    });
    expect(results.find((r) => r.id === "mcmv")?.eligible).toBe(false);
    expect(results.find((r) => r.id === "procotista-fgts")?.eligible).toBe(false);
  });

  it("applies INCC correction to consortium and increases total cost vs zero INCC", () => {
    const base = getDefaultSimulationInput();
    const withIncc = runAllSimulations({ ...base, applyInccConsortium: true }).find(
      (r) => r.category === "consortium",
    );
    const noIncc = runAllSimulations({ ...base, applyInccConsortium: false }).find(
      (r) => r.category === "consortium",
    );
    expect(withIncc && noIncc).toBeTruthy();
    if (withIncc && noIncc) {
      expect(withIncc.totals.totalInstallmentsPaid).toBeGreaterThan(
        noIncc.totals.totalInstallmentsPaid,
      );
      expect(withIncc.totals.correctionPaid).toBeGreaterThan(0);
    }
  });

  it("applies construction phase INCC when enabled for new property", () => {
    const base = getDefaultSimulationInput();
    const withObra = runAllSimulations({
      ...base,
      propertyType: "new",
      applyInccConstruction: true,
      constructionMonths: 18,
    }).find((r) => r.id === "caixa-sbpe");
    const semObra = runAllSimulations({
      ...base,
      propertyType: "new",
      applyInccConstruction: false,
      constructionMonths: 0,
    }).find((r) => r.id === "caixa-sbpe");
    if (withObra && semObra) {
      expect(withObra.totals.constructionInccAdded).toBeGreaterThan(0);
      expect(withObra.totals.totalInstallmentsPaid).toBeGreaterThan(
        semObra.totals.totalInstallmentsPaid,
      );
    }
  });

  it("reduces total interest and effective term when extra amortization is provided", () => {
    const base = getDefaultSimulationInput();
    const normal = runAllSimulations(base).find((r) => r.id === "caixa-sbpe");
    const extra = runAllSimulations({
      ...base,
      extraMonthlyAmortization: 1000,
    }).find((r) => r.id === "caixa-sbpe");
    if (normal && extra) {
      expect(extra.effectiveTermMonths).toBeLessThan(normal.effectiveTermMonths);
      expect(extra.totals.interestOrAdminPaid).toBeLessThan(normal.totals.interestOrAdminPaid);
    }
  });
});

describe("simulateSelicInvestment", () => {
  it("resolves official regressive IR brackets correctly", () => {
    expect(getSelicIrBracket(6).rate).toBe(0.225);
    expect(getSelicIrBracket(12).rate).toBe(0.2);
    expect(getSelicIrBracket(24).rate).toBe(0.175);
    expect(getSelicIrBracket(36).rate).toBe(0.15);
  });

  it("computes total yield, monthly yields and exact balance identity", () => {
    const base = getDefaultSimulationInput();
    const res = simulateSelicInvestment({
      ...base,
      termMonths: 120,
      selicInitialAmount: 100000,
      selicMonthlyContribution: 1000,
      selicAnnualRate: 0.1375,
      selicApplyIr: true,
    });

    expect(res.schedule.length).toBe(120);
    expect(res.totalContributed).toBe(100000 + 120 * 1000);
    expect(res.totalYield).toBeCloseTo(res.totalGrossYield - res.totalIr, 6);
    expect(res.finalBalance).toBeCloseTo(res.totalContributed + res.totalYield, 6);
    expect(res.firstMonthYield).toBeGreaterThan(0);
    expect(res.lastMonthYield).toBeGreaterThan(res.firstMonthYield);
    const sumMonthly = res.schedule.reduce((acc, r) => acc + r.monthlyYield, 0);
    expect(sumMonthly).toBeCloseTo(res.totalYield, 6);
  });

  it("returns higher final balance when IR discount is disabled (gross mode)", () => {
    const base = getDefaultSimulationInput();
    const net = simulateSelicInvestment({ ...base, selicApplyIr: true });
    const gross = simulateSelicInvestment({ ...base, selicApplyIr: false });
    expect(gross.totalYield).toBeGreaterThan(net.totalYield);
    expect(gross.totalIr).toBe(0);
    expect(gross.finalBalance).toBeGreaterThan(net.finalBalance);
  });

  it("handles zero initial amount and zero monthly contribution cleanly", () => {
    const base = getDefaultSimulationInput();
    const zero = simulateSelicInvestment({
      ...base,
      selicInitialAmount: 0,
      selicMonthlyContribution: 0,
    });
    expect(zero.totalYield).toBe(0);
    expect(zero.finalBalance).toBe(0);
    expect(zero.avgMonthlyYield).toBe(0);
  });

  it("deducts modality installment from monthly SELIC contribution without withdrawal", () => {
    const base = getDefaultSimulationInput();
    const results = runAllSimulations(base);
    const modality = resolveSelicDeductModality(results, "caixa-sbpe");
    expect(modality).toBeDefined();

    const noDeduct = simulateSelicInvestment(
      { ...base, selicMonthlyContribution: 5000, selicDeductInstallment: false },
      modality,
    );
    const withDeduct = simulateSelicInvestment(
      {
        ...base,
        selicMonthlyContribution: 5000,
        selicDeductInstallment: true,
        selicAllowWithdrawal: false,
      },
      modality,
    );

    expect(withDeduct.deductInstallmentEnabled).toBe(true);
    expect(withDeduct.totalDeducted).toBeGreaterThan(0);
    expect(withDeduct.totalWithdrawn).toBe(0);
    expect(withDeduct.finalBalance).toBeLessThan(noDeduct.finalBalance);
  });

  it("withdraws shortfall from SELIC balance when installment exceeds contribution and allowed", () => {
    const base = getDefaultSimulationInput();
    const results = runAllSimulations(base);
    const modality = resolveSelicDeductModality(results, "bradesco");

    const clamped = simulateSelicInvestment(
      {
        ...base,
        selicInitialAmount: 50000,
        selicMonthlyContribution: 500,
        selicDeductInstallment: true,
        selicAllowWithdrawal: false,
      },
      modality,
    );
    const withdrawn = simulateSelicInvestment(
      {
        ...base,
        selicInitialAmount: 50000,
        selicMonthlyContribution: 500,
        selicDeductInstallment: true,
        selicAllowWithdrawal: true,
      },
      modality,
    );

    expect(clamped.totalWithdrawn).toBe(0);
    expect(withdrawn.totalWithdrawn).toBeGreaterThan(0);
    expect(withdrawn.finalBalance).toBeLessThan(clamped.finalBalance);

    // Continuidade exata mês a mês: Saldo Inicial[t] === Saldo Final[t-1]
    for (let i = 1; i < withdrawn.schedule.length; i++) {
      const prev = withdrawn.schedule[i - 1];
      const cur = withdrawn.schedule[i];
      if (prev && cur) {
        expect(cur.openingBalance).toBeCloseTo(prev.balance, 6);
        expect(
          cur.openingBalance + cur.contribution - cur.withdrawal + cur.monthlyYield,
        ).toBeCloseTo(cur.balance, 6);
      }
    }
  });

  it("maintains exact row-by-row continuity between opening and closing balances with IR", () => {
    const base = getDefaultSimulationInput();
    const res = simulateSelicInvestment({
      ...base,
      termMonths: 360,
      selicInitialAmount: 200000,
      selicMonthlyContribution: 0,
      selicAnnualRate: 0.12,
      selicApplyIr: true,
    });
    const m1 = res.schedule[0];
    const m2 = res.schedule[1];
    expect(m1?.grossMonthlyYield).toBeCloseTo(1897.76, 1);
    expect(m1?.netMonthlyYield).toBeCloseTo(1613.09, 1);
    expect(m1?.balance).toBeCloseTo(201613.09, 1);
    expect(m2?.openingBalance).toBeCloseTo(m1?.balance ?? 0, 6);
  });
});
