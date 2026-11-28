export type HistoricalGrowthMethod =
  | 'cagr_all'
  | 'cagr_3yr'
  | 'latest_yoy'
  | 'industry_blend';

export interface ScenarioProjectionData {
  growthPct: number;
  revenue: number;
  deltaNominal: number;
}

export interface ProjectionYearRow {
  yearIndex: number; // 1 to 5 (Tahun T .. T+4)
  yearNumber: number; // e.g. 2022
  label: string; // e.g. "Tahun T (2022)" or "T+1 (2023)"
  baseCase: ScenarioProjectionData;
  optimistic: ScenarioProjectionData;
  pessimistic: ScenarioProjectionData;
}

export type ScenarioPresetType = 'konservatif' | 'moderat' | 'ekspansif' | 'custom';

export interface RevenueDriverConfig {
  baseYear: number; // Basis T-1 (e.g. 2021)
  macroReferenceYear: number; // Basis T-1 untuk SEKI & Damodaran (tanpa melihat > T-1)
  baseRevenue: number;
  method: HistoricalGrowthMethod;
  selectedPreset?: ScenarioPresetType;
  activeScenarioTab?: 'all' | 'base' | 'optimistic' | 'pessimistic';
  selectedSectorId: number; // Nomor sektor di SEKI Tabel VII.1
  selectedSectorName: string;
  historicalCAGR: number;
  sectorGrowthRate: number; // YoY Nominal SEKI VII.1 pada Basis T-1
  inflationRate: number; // Inflasi BI pada Basis T-1 / target BI
  industryPremiumDiscount: number; // % premium atau diskon industri
  growthRatesBase: number[]; // 5 tahun: Tahun T s.d. T+4
  growthRatesOptimistic: number[]; // 5 tahun
  growthRatesPessimistic: number[]; // 5 tahun
  optimisticSpread: number; // default +2.5%
  pessimisticSpread: number; // default 2.5% (pengurang)
  meanReversion: boolean; // melandai bertahap ke terminalGrowthTarget
  terminalGrowthTarget?: number; // default 5.5%
}

export interface HistoricalRevenuePoint {
  year: number;
  revenue: number;
  growthPct: number | null;
}

export interface HistoricalRevenueMetrics {
  historicalYears: HistoricalRevenuePoint[];
  baseYear: number;
  baseRevenue: number;
  cagrAll: number;
  cagr3Yr: number;
  latestYoY: number;
  isPassiveEntity: boolean;
}

export interface TaxAuditTrailDoc {
  dasarHukum: {
    standarPenilaian: string[];
    regulasiPajak: string[];
  };
  ringkasanEksekutif: string;
  justifikasiTeknisPenggerak: string;
  analisisKapasitasOperasional: string;
  korelasiMakroekonomiDanSektor: string;
  analisisRentangKewajaran: string;
  kesimpulanDefensibilitas: string;
}

export interface RevenueProjectionResult {
  baseYear: number;
  valuationYear: number;
  macroReferenceYear: number;
  baseRevenue: number;
  isPassiveEntity: boolean;
  historicalMetrics: HistoricalRevenueMetrics;
  historicalYears: HistoricalRevenuePoint[];
  drivers: RevenueDriverConfig;
  projectionRows: ProjectionYearRow[];
  cagr5Year: {
    baseCase: number;
    optimistic: number;
    pessimistic: number;
  };
  totalRevenue5Year: {
    baseCase: number;
    optimistic: number;
    pessimistic: number;
  };
  taxAuditTrail: TaxAuditTrailDoc;
}
