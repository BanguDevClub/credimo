export type AmortizationSystem = "SAC" | "PRICE";
export type RateConvention = "nominal" | "effective";
export type RegionKey = "norte_nordeste" | "sul_sudeste_co";
export type ExtraAmortizationMode = "reduce_term" | "reduce_installment";
export type FgtsUsageMode = "balance_24m" | "monthly_cap_80";
export type PresetGroup = "mcmv" | "fgts" | "bank" | "consortium";
export type PresetKind = "financing" | "consortium";
export type ViewMode = "total" | "installment" | "composition";
export type ConsortiumCorrectionMode = "annual" | "monthly";
export type ConsortiumBidType = "own" | "embedded";
export type SelicContributionMode = "mirror" | "fixed" | "rent_diff";
export type ThemeMode = "light" | "dark";

export interface MipAgeBracket {
  minAge: number;
  maxAge: number;
  monthlyPercent: number;
}

export interface IrBracket {
  id: string;
  maxDays: number | null;
  ratePercent: number;
  label: string;
}

export interface DataSource {
  id: string;
  title: string;
  publisher: string;
  url: string;
  retrievedAt: string;
  notes: string;
}

export interface RegionalRatePair {
  cotista: number;
  nao_cotista: number;
}

export interface ModalityPreset {
  id: string;
  group: PresetGroup;
  name: string;
  shortName: string;
  institution: string;
  description: string;
  colorToken: string;
  kind: PresetKind;
  enabledByDefault: boolean;
  annualInterestPercent: number;
  annualInterestByRegion?: Record<RegionKey, RegionalRatePair>;
  propertyCeiling: number | null;
  maxFinancedAmount?: number;
  incomeLimit?: number | null;
  maxTermMonths: number;
  maxLtvPercent: number;
  subsidyMaxByRegion?: Record<RegionKey, number>;
  defaultSubsidy: number;
  monthlyAdminFee: number;
  upfrontEvaluationFee: number;
  upfrontEvaluationPercent?: number;
  tacFee: number;
  indexer: "TR" | "INCC";
  sourceIds: string[];
}

export interface ModalityOverride {
  enabled: boolean;
  annualInterestPercent: number;
  subsidy: number;
  monthlyAdminFee: number;
  upfrontEvaluationFee: number;
  tacFee: number;
  customTermMonths?: number;
}

export interface ConsortiumConfig {
  termMonths: number;
  adminFeeTotalPercent: number;
  reserveFundPercent: number;
  insuranceMonthlyPercent: number;
  correctionMode: ConsortiumCorrectionMode;
  bidPercent: number;
  bidType: ConsortiumBidType;
  contemplationMonth: number;
  bidStrategy: ExtraAmortizationMode;
  returnReserveFundAtEnd: boolean;
}

export interface SelicConfig {
  annualRatePercent: number;
  percentOfSelic: number;
  custodyFeeAnnualPercent: number;
  custodyExemptionLimit: number;
  applyCustodyFee: boolean;
  enableMonthlyContributions: boolean;
  useCustomInitialDeposit: boolean;
  payInstallmentFromYield: boolean;
  allowPrincipalDrawdown: boolean;
  contributionMode: SelicContributionMode;
  fixedInitialDeposit: number;
  fixedMonthlyDeposit: number;
  monthlyRent: number;
  rentAnnualAdjustmentPercent: number;
}

export interface FgtsConfig {
  enabled: boolean;
  mode: FgtsUsageMode;
  initialBalance: number;
  depositPercentOfIncome: number;
  annualInterestPercent: number;
  intervalMonths: number;
  maxInstallmentReductionPercent: number;
}

export interface SimulationConfig {
  propertyValue: number;
  downPaymentPercent: number;
  termMonths: number;
  borrowerAge: number;
  familyIncome: number;
  isCotistaFgts: boolean;
  region: RegionKey;
  amortizationSystem: AmortizationSystem;
  rateConvention: RateConvention;
  useAgeBasedMip: boolean;
  customMipMonthlyPercent: number;
  dfiMonthlyPercent: number;
  includeUpfrontFeesInTotal: boolean;
  trAnnualPercent: number;
  inccAnnualPercent: number;
  sfhCeilingValue: number;
  sfhCeilingAnnualRate: number;
  extraAmortizationMonthly: number;
  extraAmortizationMode: ExtraAmortizationMode;
  fgts: FgtsConfig;
  consortium: ConsortiumConfig;
  selic: SelicConfig;
  overrides: Record<string, ModalityOverride>;
  referenceModalityId: string;
}

export interface MonthlyModalityRow {
  month: number;
  year: number;
  openingBalance: number;
  monetaryCorrection: number;
  correctedBalance: number;
  amortization: number;
  interest: number;
  mipInsurance: number;
  dfiInsurance: number;
  adminFee: number;
  reserveFund: number;
  extraAmortization: number;
  fgtsAmortization: number;
  installment: number;
  closingBalance: number;
  cumulativePaid: number;
  cumulativeAmortization: number;
  cumulativeExtraAmortization: number;
  cumulativeFgtsAmortization: number;
  cumulativeInterest: number;
  cumulativeCorrection: number;
  cumulativeInsurance: number;
  cumulativeFees: number;
  cumulativeReserveFund: number;
  letterValue?: number;
  appliedMipPercent: number;
  bidPaid: number;
}

export interface ModalityResult {
  preset: ModalityPreset;
  colorHex: string;
  financedAmount: number;
  downPaymentAmount: number;
  subsidyApplied: number;
  upfrontFees: number;
  effectiveTermMonths: number;
  annualInterestPercent: number;
  monthlyInterestPercent: number;
  effectiveAnnualPercent: number;
  firstInstallment: number;
  lastInstallment: number;
  averageInstallment: number;
  maxInstallment: number;
  totalPaid: number;
  totalInterest: number;
  totalCorrection: number;
  totalInsurance: number;
  totalFees: number;
  totalReserveFund: number;
  reserveFundReturned: number;
  totalAmortization: number;
  totalExtraAmortization: number;
  totalFgtsAmortization: number;
  incomeCommitmentFirstPercent: number;
  estimatedCetAnnualPercent: number;
  regime: "SFH" | "SFI" | "CONSÓRCIO";
  warnings: string[];
  rows: MonthlyModalityRow[];
}

export interface SelicMonthlyRow {
  month: number;
  year: number;
  contribution: number;
  principalInvested: number;
  grossBalance: number;
  grossMonthlyYield: number;
  grossCumulativeYield: number;
  custodyFeeMonthly: number;
  custodyFeeCumulative: number;
  irProvision: number;
  effectiveIrRatePercent: number;
  netBalance: number;
  netCumulativeYield: number;
  netMonthlyYield: number;
  yieldUsedForInstallment: number;
  cumulativeYieldUsed: number;
  outOfPocketInstallment: number;
  realizedIrPaid: number;
  cumulativeRealizedIr: number;
}

export interface SelicResult {
  referenceModalityId: string;
  referenceModalityName: string;
  payInstallmentFromYield: boolean;
  allowPrincipalDrawdown: boolean;
  depletionMonth: number | null;
  initialDeposit: number;
  effectiveAnnualRatePercent: number;
  effectiveMonthlyRatePercent: number;
  finalPrincipalInvested: number;
  finalGrossBalance: number;
  finalGrossYield: number;
  finalCustodyFees: number;
  finalIrProvision: number;
  finalEffectiveIrPercent: number;
  finalNetBalance: number;
  finalNetYield: number;
  finalNetMonthlyYield: number;
  finalYieldUsedForInstallments: number;
  finalOutOfPocketPaid: number;
  finalRealizedIrPaid: number;
  monthsFullyCoveredByYield: number;
  rows: SelicMonthlyRow[];
}

export interface TimeRangeFilter {
  startMonth: number;
  endMonth: number;
  preset: "all" | "1y" | "5y" | "10y" | "20y" | "custom";
}

export interface ChartDisplayFilters {
  showSelic: boolean;
  showSelicGross: boolean;
  showTotalWealthOverlay: boolean;
  showDownPaymentInTotal: boolean;
  showAmortizationBreakdown: boolean;
  highlightCrossover: boolean;
  groupByYear: boolean;
  selectedCompositionId: string;
  selectedTableModalityId: string;
  activeGroups: Record<PresetGroup, boolean>;
}

export interface SavedScenario {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  config: SimulationConfig;
  viewMode: ViewMode;
  filters: ChartDisplayFilters;
  timeRange: TimeRangeFilter;
}
