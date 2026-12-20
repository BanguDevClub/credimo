export type RegionKey = "norte" | "nordeste" | "centro-oeste" | "sudeste" | "sul";
export type CityCapKey = "metropolis" | "large" | "medium" | "small";
export type PropertyType = "new" | "used";
export type AmortizationSystem = "SAC" | "PRICE";
export type ModalityCategory = "mcmv" | "procotista" | "bank" | "consortium";

export interface SourceRef {
  id: string;
  title: string;
  publisher: string;
  url: string;
  accessedAt: string;
  notes: string;
}

export interface McmvSubTier {
  label: string;
  incomeMax: number;
  rateCotista: number;
  rateNaoCotista: number;
}

export interface McmvTierData {
  id: string;
  code: string;
  label: string;
  incomeMin: number;
  incomeMax: number;
  rateCotistaNorteNordeste?: number;
  rateCotistaDemais?: number;
  rateNaoCotistaNorteNordeste?: number;
  rateNaoCotistaDemais?: number;
  subTiers?: McmvSubTier[];
  hasSubsidy: boolean;
  usesCityCap: boolean;
  nationalPropertyCap: number;
  colorLight: string;
  colorDark: string;
}

export interface BankData {
  id: string;
  label: string;
  shortLabel: string;
  nominalRateAnnual: number;
  ltvSac: number;
  ltvPrice: number;
  maxTermMonths: number;
  evaluationFee: number;
  adminFeeMonthly: number;
  colorLight: string;
  colorDark: string;
  notes: string;
  sourceIds: string[];
}

export interface ConsortiumData {
  id: string;
  label: string;
  shortLabel: string;
  adminFeeTotal: number;
  reserveFundTotal: number;
  prestamistaMonthly: number;
  defaultTermMonths: number;
  maxTermMonths: number;
  colorLight: string;
  colorDark: string;
  notes: string;
  sourceIds: string[];
}

export interface IndexPoint {
  month: string;
  label: string;
  ratePct: number;
}

export interface MipBand {
  minAge: number;
  maxAge: number;
  monthlyRate: number;
  label: string;
}

export interface SimulationInput {
  propertyValue: number;
  downPayment: number;
  fgtsDownPayment: number;
  familyIncome: number;
  termMonths: number;
  age: number;
  region: RegionKey;
  citySize: CityCapKey;
  propertyType: PropertyType;
  isCotista: boolean;
  firstPropertySfh: boolean;
  amortizationSystem: AmortizationSystem;
  // Indexadores e filtros avançados
  applyTr: boolean;
  trAnnualRate: number;
  applyInccConstruction: boolean;
  constructionMonths: number;
  applyInccConsortium: boolean;
  inccAnnualRate: number;
  // Seguros e tarifas
  includeMip: boolean;
  includeDfi: boolean;
  includeAdminFee: boolean;
  includeAcquisitionCosts: boolean;
  itbiRate: number;
  registryRate: number;
  deedRate: number;
  dfiMonthlyRate: number;
  // Amortização extra
  extraMonthlyAmortization: number;
  fgtsBiennialAmortization: number;
  // Consórcio
  consortiumId: string;
  consortiumTermMonths: number;
  consortiumBidPct: number;
  consortiumContemplationMonth: number;
  // Exibição / seleção
  includeDownPaymentInTotal: boolean;
  customBankRateAnnual: number;
  includeCustomBank: boolean;
  // Aporte / rendimento SELIC
  selicEnabled: boolean;
  selicAnnualRate: number;
  selicInitialAmount: number;
  selicMonthlyContribution: number;
  selicApplyIr: boolean;
  selicDeductInstallment: boolean;
  selicDeductModalityId: string;
  selicAllowWithdrawal: boolean;
}

export interface SelicMonthlyRow {
  month: number;
  year: number;
  openingGrossBalance: number;
  openingBalance: number;
  plannedContribution: number;
  deductedInstallment: number;
  contribution: number;
  withdrawal: number;
  grossMonthlyYield: number;
  netMonthlyYield: number;
  monthlyYield: number;
  cumulativeContributed: number;
  cumulativeDeducted: number;
  cumulativeWithdrawn: number;
  cumulativeGrossYield: number;
  cumulativeIr: number;
  cumulativeNetYield: number;
  cumulativeYield: number;
  grossBalance: number;
  netBalance: number;
  balance: number;
}

export interface SelicSimulationResult {
  enabled: boolean;
  annualRate: number;
  effectiveMonthlyRate: number;
  irApplied: boolean;
  irRate: number;
  irLabel: string;
  termMonths: number;
  initialAmount: number;
  monthlyContribution: number;
  deductInstallmentEnabled: boolean;
  deductModalityId?: string;
  deductModalityLabel?: string;
  allowWithdrawal: boolean;
  totalDeducted: number;
  totalWithdrawn: number;
  totalPlannedContributed: number;
  totalContributed: number;
  totalGrossYield: number;
  totalIr: number;
  totalNetYield: number;
  totalYield: number;
  finalGrossBalance: number;
  finalNetBalance: number;
  finalBalance: number;
  firstMonthYield: number;
  lastMonthYield: number;
  avgMonthlyYield: number;
  schedule: SelicMonthlyRow[];
}

export interface MonthlyScheduleRow {
  month: number;
  year: number;
  openingBalance: number;
  correction: number;
  amortization: number;
  extraAmortization: number;
  interestOrFee: number;
  reserveFund: number;
  insuranceMip: number;
  insuranceDfi: number;
  adminFee: number;
  installment: number;
  totalOutflow: number;
  cumulativePaid: number;
  closingBalance: number;
  ageAtMonth: number;
}

export interface SimulationResult {
  id: string;
  label: string;
  shortLabel: string;
  category: ModalityCategory;
  colorLight: string;
  colorDark: string;
  eligible: boolean;
  ineligibilityReason?: string;
  warnings: string[];
  sfhQualified: boolean;
  effectiveTermMonths: number;
  nominalRateAnnual: number;
  rateLabel: string;
  subsidyAmount: number;
  adjustedDownPayment: number;
  financedAmount: number;
  initialCosts: {
    itbi: number;
    evaluationFee: number;
    registryFee: number;
    deedFee: number;
    total: number;
  };
  totals: {
    principalPaid: number;
    interestOrAdminPaid: number;
    reserveFundPaid: number;
    correctionPaid: number;
    constructionInccAdded: number;
    insuranceMipPaid: number;
    insuranceDfiPaid: number;
    adminFeePaid: number;
    totalInstallmentsPaid: number;
    totalPaidWithEntryAndFees: number;
    grandTotal: number;
  };
  firstInstallment: number;
  lastInstallment: number;
  maxInstallment: number;
  avgInstallment: number;
  incomeCommitmentPct: number;
  cetAnnualApprox: number;
  schedule: MonthlyScheduleRow[];
}
