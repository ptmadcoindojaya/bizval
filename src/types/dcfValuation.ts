import {
  DlomBenchmarkLookup,
  DlomCalculationResult,
  DlomFactor,
  JenisPerusahaan,
  PengendalianSaham,
  SahamYangDinilai,
} from './dlom';
import { DlocCalculationResult, DlocFactor } from './dloc';

export type ValuationMethod = 'FCFF' | 'FCFE';
export type TerminalValueMethod = 'gordon' | 'exit_multiple';
export type ValuationScenarioName = 'Base Case' | 'Optimistis' | 'Pesimistis';
export type Stage4BaseApproachMode = 'dcf' | 'ntav' | 'reconciled';

export interface DiscountRateConfig {
  // 1. Cost of Equity (CAPM)
  riskFreeRateRf: number; // Yield SBN 10 Tahun RI (Basis T-1)
  betaEquity: number; // Beta saham tertimbang / re-levered Hamada (Basis T-1)
  marketRiskPremiumMRP: number; // Equity Risk Premium Indonesia (Damodaran Basis T-1)
  countryRiskPremiumCRP?: number; // Country Risk Premium di luar beta (Diskonto Michael)
  sizeCompanyRiskPremiumSCRP: number; // Size Premium + Specific Company Risk Premium

  // 2. Cost of Debt
  preTaxCostOfDebt: number; // Suku bunga kredit perbankan (SEKI Tabel I.26 Basis T-1)
  effectiveTaxRate: number; // Tarif PPh Badan (UU HPP No. 7/2021)

  // 3. Capital Structure Weighting
  targetDebtWeightPct: number; // Proporsi Utang terhadap Total Modal (Wd %)
  targetEquityWeightPct: number; // Proporsi Ekuitas terhadap Total Modal (We %)
  useHistoricalCapitalStructure: boolean;
}

export interface TerminalValueConfig {
  method: TerminalValueMethod;
  longTermGrowthRateG: number; // Perpetual Growth Rate (<= PDB/inflasi Basis T-1)
  exitMultipleEVtoEBITDA: number; // Exit Multiple EV/EBITDA
}

export interface CapitalDetailsConfig {
  totalSharesOutstanding: number;
  parValuePerShare: number;
  nonOperatingAssets: number;
}

export interface CashFlowYearMetrics {
  yearIndex: number; // 1 to 5
  yearNumber: number; // T..T+4
  label: string; // e.g. "T (2022)"

  // Flow inputs from Income & Balance Sheet (T s.d. T+4)
  revenue: number;
  ebit: number;
  otherIncome?: number;
  interestExpense?: number;
  ebt?: number;
  corporateTaxExpense?: number;
  effectiveTaxRate: number;
  nopat: number; // EAT + Interest * (1 - t)
  netIncome: number; // EAT
  depreciation: number;
  capex: number;
  deltaNWC: number;
  deltaNWCMethod?: 'standard' | 'incremental' | 'guardrail';
  isNwcSpikeWarning?: boolean;
  nwcToEbitRatio?: number;
  nwcWarningMessage?: string;
  netBorrowing: number; // Delta Short Debt + Delta Long Debt

  // Arus Kas Bebas
  fcff: number; // NOPAT + Depr - Capex - DeltaNWC
  fcfe: number; // NetIncome + Depr - Capex - DeltaNWC + NetBorrowing

  // Discounting (Year-End)
  discountPeriod: number;
  discountFactorWACC: number;
  discountFactorKe: number;
  pvFCFF: number;
  pvFCFE: number;
}

export interface WACCBreakdown {
  costOfEquityKe: number; // Rf + Beta * MRP + SCRP
  costOfDebtPreTax: number;
  costOfDebtAfterTaxKd: number; // Kd_pre * (1 - t)
  weightDebtWd: number;
  weightEquityWe: number;
  wacc: number;
  taxShieldDeductibilityNote: string;
}

export interface ValuationSummaryResult {
  method: ValuationMethod;
  discountRateApplied: number; // WACC for FCFF, Ke for FCFE
  discountRateLabel: string;

  // Cumulative PV of Projection Period (T s.d. T+4)
  sumPvFCF: number;

  // Terminal Value (T+4)
  terminalYearFCF: number;
  terminalValueNominal: number;
  discountFactorTerminal: number;
  pvTerminalValue: number;
  terminalValuePctOfTotal: number;

  // Enterprise Value (EV)
  enterpriseValue: number;

  // Bridge from EV to Equity Value
  cashAndEquivalents: number;
  nonOperatingAssets: number;
  totalInterestBearingDebt: number;
  netDebt: number; // Debt - Cash
  indicativeEquityValue: number;

  // Per Share
  totalShares: number;
  valuePerShare: number;
  parValuePerShare: number;
  priceToBookValuePBV: number;
  priceToEarningsPE: number;
}

export interface SensitivityMatrixCell {
  discountRate: number;
  growthRate: number;
  indicativeEquityValue: number;
  valuePerShare: number;
  isBaseCase: boolean;
}

export interface ValuationTaxAuditTrail {
  dasarHukum: string[];
  justifikasiDiscountRate: string;
  justifikasiTerminalGrowth: string;
  defensibilitasTransferPricing: string;
  kesimpulanValuasiPajak: string;
  armLengthChecklist: Array<{
    parameter: string;
    nilaiTerpilih: string;
    rentangWajarBenchmark: string;
    regulasi: string;
    status: 'compliant' | 'warning';
    catatanFiskal: string;
  }>;
}

export interface FullValuationModelResult {
  baseYear: number;
  valuationYear: number;
  scenarioName: ValuationScenarioName;
  companyName: string;
  waccBreakdown: WACCBreakdown;
  discountRateConfig: DiscountRateConfig;
  terminalValueConfig: TerminalValueConfig;
  capitalConfig: CapitalDetailsConfig;
  cashFlowYears: CashFlowYearMetrics[];
  fcffValuation: ValuationSummaryResult;
  fcfeValuation: ValuationSummaryResult;
  sensitivityMatrixFCFF: {
    discountRates: number[];
    growthRates: number[];
    cells: SensitivityMatrixCell[][];
  };
  sensitivityMatrixFCFE: {
    discountRates: number[];
    growthRates: number[];
    cells: SensitivityMatrixCell[][];
  };
  taxAuditTrail: ValuationTaxAuditTrail;
}

export interface NtavValuationDetails {
  t0Year: number;
  totalAssetsT0: number;
  currentAssetsT0: number;
  fixedAssetsNetT0: number;
  intangibleAssetsT0: number;
  otherAssetsT0: number;
  tangibleAssetsT0: number;
  shortTermLiabT0: number;
  longTermLiabT0: number;
  totalLiabilitiesT0: number;
  bookEquityT0: number;
  navAssetAdjustment: number;
  navLiabilityAdjustment: number;
  adjustedTotalAssets: number;
  adjustedTotalLiabilities: number;
  navFairEquity100Pct: number;
  navValuePerShare: number;
}

export interface MultiMethodComparisonDetails {
  dcfEquityValue: number;
  multiplesPerValue: number;
  multiplesPbvValue: number;
  multiplesEvEbitdaEquityValue: number;
  multiplesBlendedEquityValue: number;
  ntavEquityValue: number;
  weightDcfPct: number;
  weightMultiplesPct: number;
  weightNavPct: number;
  reconciledEquityValue: number;
}

export interface WaterfallValuationResult {
  // Step 1: Base 100% Equity before DLOC & DLOM
  step1BaseEquity100Pct: number;
  step1ValuePerSharePreDiscounts: number;

  // Step 2: DLOC (Minority Control Discount)
  applyDloc: boolean;
  isMinority: boolean;
  step2DlocPctApplied: number;
  step2DlocDiscountRp: number;
  step2MarketableMinorityValue: number;

  // Step 3: DLOM (Marketability Discount)
  applyDlom: boolean;
  step3DlomPctApplied: number;
  step3DlomDiscountRp: number;
  step3FinalFairValueOfEquityRaw: number;
  step3FinalFairValueOfEquity: number; // Post Safety Floor SPT if triggered

  // Combined Effective Discount
  totalDiscountRp: number;
  totalEffectiveDiscountPct: number; // 1 - (1-DLOC)*(1-DLOM)

  // Step 4: Per Share & Transferred Portion
  totalShares: number;
  sharesTransferred: number;
  ownershipPct: number;
  step4ValuePerSharePostDiscountsRaw: number;
  step4ValuePerSharePostDiscounts: number; // Effective (with Safety Floor SPT if triggered)
  step4TransferredSharesValue: number;

  // Safety Floor SPT Rule (if DCF/Waterfall <= 0, fallback to Book Equity SPT per share)
  isFloorSptActive: boolean;
  floorValuePerShare: number;

  // Audit Narrative
  taxAuditNarrative: string;
}

export interface Stage4SavedConfig {
  // Bagian 4A — Indikasi Nilai Dasar
  activeApproachMode: Stage4BaseApproachMode;
  activeMethod: ValuationMethod;
  activeScenario: ValuationScenarioName;
  navAssetAdjustment: number;
  navLiabilityAdjustment: number;

  // Bagian 4B — Profil & Kuesioner DLOC & DLOM
  jenisPerusahaanOverride?: JenisPerusahaan;
  sahamYangDinilaiOverride?: SahamYangDinilai;
  pengendalian: PengendalianSaham;
  dlocFactors: DlocFactor[];
  dlomFactors: DlomFactor[];
  isCustomDlocRange: boolean;
  customDlocMin?: number;
  customDlocMax?: number;
  isCustomDlomRange: boolean;
  customDlomMin?: number;
  customDlomMax?: number;

  // Waterfall controls
  applyDlocOverride?: boolean;
  applyDlom: boolean;
  useManualDiscountOverride: boolean;
  manualDlocPct: number;
  manualDlomPct: number;
}

export interface Stage4ComputedBundle {
  resolvedConfig: Stage4SavedConfig;
  isPassiveZeroSales: boolean;
  dcfModel: FullValuationModelResult;
  activeDcfSummary: ValuationSummaryResult;
  activeSensitivity: {
    discountRates: number[];
    growthRates: number[];
    cells: SensitivityMatrixCell[][];
  };
  ntavDetails: NtavValuationDetails;
  multiMethodDetails: MultiMethodComparisonDetails;
  baseIndicatedEquity100Pct: number;
  baseApproachLabel: string;
  effectiveJenisPerusahaan: JenisPerusahaan;
  effectiveSahamYangDinilai: SahamYangDinilai;
  effectivePengendalian: PengendalianSaham;
  activeBenchmark: DlomBenchmarkLookup;
  dlocResult: DlocCalculationResult;
  dlomResult: DlomCalculationResult;
  effectiveDlocPct: number;
  effectiveDlomPct: number;
  effectiveApplyDloc: boolean;
  waterfall: WaterfallValuationResult;
}
