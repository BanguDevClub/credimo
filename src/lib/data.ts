import rawData from "../data/credimo-data.json" with { type: "json" };
import type {
  BankData,
  CityCapKey,
  ConsortiumData,
  IndexPoint,
  McmvTierData,
  MipBand,
  RegionKey,
  SourceRef,
} from "../types/simulation.ts";

export const credimoData = rawData;

export const SOURCES: SourceRef[] = rawData.sources;
export const MCMV_TIERS: McmvTierData[] = rawData.mcmv.tiers;
export const BANKS: BankData[] = rawData.banks;
export const CONSORTIUMS: ConsortiumData[] = rawData.consortiums;
export const MIP_BANDS: MipBand[] = rawData.insurancesAndFees.mipBands;

export const REGION_OPTIONS: Array<{ value: RegionKey; label: string; maxSubsidy: number }> = (
  Object.entries(rawData.mcmv.subsidyByRegion) as Array<
    [RegionKey, { label: string; maxSubsidy: number }]
  >
).map(([value, info]) => ({
  value,
  label: info.label,
  maxSubsidy: info.maxSubsidy,
}));

export const CITY_SIZE_OPTIONS: Array<{ value: CityCapKey; label: string; capFaixa1e2: number }> = (
  Object.entries(rawData.mcmv.cityCaps) as Array<
    [CityCapKey, { label: string; capFaixa1e2: number }]
  >
).map(([value, info]) => ({
  value,
  label: info.label,
  capFaixa1e2: info.capFaixa1e2,
}));

export const TR_HISTORY_2025: IndexPoint[] = rawData.indexes.tr.history2025;
export const TR_HISTORY_2026: IndexPoint[] = rawData.indexes.tr.history2026;
export const INCC_HISTORY_2026: IndexPoint[] = rawData.indexes.incc.history2026;
export const SELIC_DATA = rawData.indexes.selic;

export const REPO_URL = "https://github.com/BanguDevClub/credimo";
