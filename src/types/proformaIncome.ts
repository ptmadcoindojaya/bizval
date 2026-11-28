export interface ProformaCostDriversConfig {
  // 1. HPP / COGS Driver
  cogsPercentOfSales: number; // e.g. 51.5%
  cogsEfficiencyTrendBps: number; // annual efficiency improvement in bps (e.g. 20 bps/yr)

  // 2. OPEX Drivers (Fixed vs Variable)
  variableSellingPercent: number; // e.g. 1.3% of sales (komisi, logistik, pemasaran)
  fixedAdminBaseNominal: number; // fixed overhead base nominal (Rp)
  fixedAdminInflationIndex: number; // annual inflation index (e.g. 2.5%)
  variableAdminPercent: number; // e.g. 2.2% of sales

  // 3. Penyusutan & Amortisasi (Depreciation)
  annualDepreciationNominal: number; // Rp/tahun
  capexPercentOfSales: number; // e.g. 2.5% of sales
  depreciationOnNewCapexPercent: number; // e.g. 12.5% (8-year straight line)

  // 4. Non-Operating (Proyeksi Pendapatan / (Beban) Lain-lain & Beban Bunga)
  loanInterestRatePercent: number; // e.g. 8.65% (SEKI I.26 / Tahap 2 benchmark)
  netOtherExpensePercent: number; // % of sales for additional other income/expense if applicable
  passiveFinancialIncomeNominal?: number; // Nominal basis Pendapatan / (Beban) Lain-lain dari SPT Form 8A (Rp)
  passiveIncomeGrowthPct?: number; // Pertumbuhan tahunan Pendapatan Lain-lain (%) berdasarkan tren historis SPT Form 8A
  annualInterestExpenseNominal?: number; // Beban Bunga Pinjaman Tahunan (Rp)

  // 5. Pajak Penghasilan Badan & Koreksi Fiskal
  corporateTaxRate: number; // standard 22% (UU HPP No. 7/2021)
  usePasal31E: boolean; // fasilitas diskon 50% jika peredaran bruto <= 50M
  fiscalCorrectionPercentOfOpex: number; // e.g. 3.0% non-deductible expenses

  // 6. Skenario Tampilan Aktif
  activeScenario?: 'Base Case' | 'Optimistis' | 'Pesimistis';
}

export interface ProformaYearMetrics {
  yearIndex: number; // 1 to 5
  yearNumber: number; // e.g. 2022
  label: string; // e.g. "Tahun T (2022)" or "T+1 (2023)"

  // 1. Revenue
  revenue: number;
  revenueGrowthPct: number;

  // 2. COGS & Gross Profit
  cogs: number;
  cogsPercent: number;
  grossProfit: number;
  grossProfitMargin: number;

  // 3. OPEX Breakdown
  sellingExpense: number;
  sellingExpensePercent: number;
  adminExpense: number;
  adminExpensePercent: number;
  depreciationExpense: number;
  totalOpex: number;
  opexPercent: number;

  // 4. EBIT & EBITDA
  operatingIncomeEBIT: number;
  ebitMargin: number;
  ebitda: number;
  ebitdaMargin: number;

  // 5. Non-Operating (Pendapatan / (Beban) Lain-lain & Beban Bunga) & 6. EBT
  otherIncome: number; // Proyeksi Pendapatan / (Beban) Lain-lain (mengacu tren SPT Form 8A)
  otherIncomeGrowthPct: number; // Tren pertumbuhan YoY Pendapatan Lain-lain (%)
  interestExpense: number; // Beban Bunga
  netInterestAndOtherExpense: number; // otherIncome - interestExpense
  nonOperatingIncomeExpense: number; // alias = netInterestAndOtherExpense
  earningsBeforeTaxEBT: number; // EBIT + otherIncome - interestExpense
  ebt: number; // alias = earningsBeforeTaxEBT
  ebtMargin: number;

  // 7. Fiscal & Tax (PPh Badan 22%)
  fiscalCorrection: number; // Koreksi fiskal positif
  taxableIncomePhKP: number; // Penghasilan Kena Pajak (PhKP)
  corporateTaxExpense: number; // Beban PPh Badan
  effectiveTaxRate: number; // Tax / EBT (%)

  // 8. Net Income (EAT)
  netIncome: number;
  netProfitMargin: number;
}

export interface ProformaScenarioResult {
  scenarioName: 'Base Case' | 'Optimistis' | 'Pesimistis';
  years: ProformaYearMetrics[];
  cagr5YearRevenue: number;
  cagr5YearNetIncome: number;
  total5YearRevenue: number;
  total5YearCogs: number;
  total5YearGrossProfit: number;
  total5YearSellingExpense: number;
  total5YearAdminExpense: number;
  total5YearDepreciation: number;
  total5YearOpex: number;
  total5YearEBIT: number;
  total5YearEBITDA: number;
  total5YearOtherIncome: number;
  total5YearInterestExpense: number;
  total5YearNetOther: number;
  total5YearEBT: number;
  total5YearFiscalCorrection: number;
  total5YearPhKP: number;
  total5YearTax: number;
  total5YearNetIncome: number;
  avgGrossMargin: number;
  avgEbitdaMargin: number;
  avgEbitMargin: number;
  avgNetMargin: number;
}

export interface ProformaTaxAuditTrail {
  dasarHukum: string[];
  justifikasiHPPdanGrossMargin: string;
  justifikasiOpexDanOperatingMargin: string;
  perlakuanFiskalDanPajakBadan: string;
  pengujianTNMMDanPLI: string;
  kesimpulanKepatuhanTransferPricing: string;
}

export interface ProformaBaseYearActuals {
  year: number;
  revenue: number;
  cogs: number;
  grossProfit: number;
  grossMarginPct: number;
  sellingExpense: number;
  adminExpense: number;
  depreciationExpense: number;
  totalOpex: number;
  operatingIncomeEBIT: number;
  ebitMarginPct: number;
  ebitda: number;
  ebitdaMarginPct: number;
  otherIncome: number;
  interestExpense: number;
  netInterestAndOtherExpense: number;
  earningsBeforeTaxEBT: number;
  fiscalCorrection: number;
  taxableIncomePhKP: number;
  corporateTaxExpense: number;
  netIncome: number;
  netMarginPct: number;
}

export interface ProFormaIncomeStatementResult {
  baseYear: number;
  baseRevenue: number;
  historicalBaseline: {
    avgCogsPercent: number;
    avgGrossMargin: number;
    avgSellingPercent: number;
    avgAdminPercent: number;
    avgOpexPercent: number;
    avgEbitMargin: number;
    avgNetMargin: number;
    avgEffectiveTaxRate: number;
    avgDepreciation?: number;
    latestYear?: number;
    latestSales?: number;
    isPassiveEntity?: boolean;
    avgFixedAdminNominal?: number;
    avgPassiveFinancialIncomeNominal?: number;
    latestOtherIncomeNominal?: number;
    avgOtherIncomeNominal?: number;
    otherIncomeGrowthPct?: number;
    latestInterestExpenseNominal?: number;
    netOtherPct?: number;
    baseYearActuals?: ProformaBaseYearActuals;
  };
  driversConfig: ProformaCostDriversConfig;
  baseCase: ProformaScenarioResult;
  optimistic: ProformaScenarioResult;
  pessimistic: ProformaScenarioResult;
  taxAuditTrail: ProformaTaxAuditTrail;
}
