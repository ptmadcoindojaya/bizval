export interface ProformaWorkingCapitalConfig {
  dsoDays: number; // Days Sales Outstanding (Piutang Usaha), e.g. 55 hari
  dioDays: number; // Days Inventory Outstanding (Persediaan), e.g. 50 hari
  dpoDays: number; // Days Payable Outstanding (Hutang Usaha), e.g. 45 hari
  otherCurrentAssetsPercentOfSales: number; // Uang muka, beban dibayar di muka, dll (% of sales), e.g. 1.8%
  otherCurrentLiabilitiesPercentOfSales: number; // Biaya akrual, pajak terutang lancar (% of sales), e.g. 2.2%
}

export interface ProformaFixedAssetsConfig {
  capexPercentOfSales: number; // Belanja modal tahunan (% terhadap Pendapatan), e.g. 2.5%
  depreciationOnNewCapexPercent: number; // Penyusutan atas aset baru per tahun (metode garis lurus), e.g. 12.5%
  annualDepreciationBase: number; // Beban penyusutan aset lama per tahun
  otherNonCurrentAssetsGrowthPct: number; // Pertumbuhan aset tidak lancar lainnya per tahun, e.g. 1.0%
}

export interface ProformaFinancingConfig {
  dividendPayoutRatio: number; // Dividend Payout Ratio (% DPR dari Laba Bersih), e.g. 25%
  longTermDebtRepaymentRate: number; // % Amortisasi/pelunasan hutang bank jangka panjang per tahun, e.g. 15%
  newDebtBorrowingPercentOfCapex: number; // % Capex yang didanai dengan utang baru, e.g. 20%
  shortTermBankDebtPercentOfSales: number; // Fasilitas pinjaman modal kerja bank (% of sales), e.g. 2.5%
  paidInCapitalAddition: number; // Tambahan setoran modal saham baru (Rp), default 0
}

export interface ProformaBalanceSheetSavedConfig {
  workingCapitalConfig: ProformaWorkingCapitalConfig;
  fixedAssetsConfig: ProformaFixedAssetsConfig;
  financingConfig: ProformaFinancingConfig;
  useNwcSafetyGuard: boolean;
  activeScenario?: 'Base Case' | 'Optimistis' | 'Pesimistis';
}

export interface ProformaBalanceSheetYear {
  yearIndex: number; // 0 for base year T-1 (T0), 1 to 5 for T s.d. T+4
  yearNumber: number; // e.g. 2021, 2022..2026
  label: string; // e.g. "Basis T-1 (2021)", "2022 (T)"

  // Flow inputs from Proforma Income Statement
  revenue: number;
  cogs: number;
  netIncome: number;
  depreciation: number;
  capex: number;

  // 1. AKTIVA LANCAR (Current Assets)
  kasDanSetaraKas: number;
  piutangUsaha: number;
  persediaan: number;
  aktivaLancarLainnya: number;
  totalAktivaLancar: number;

  // 2. AKTIVA TIDAK LANCAR (Non-Current Assets)
  asetTetapBruto: number;
  akumulasiPenyusutan: number;
  asetTetapBersih: number; // Net PP&E
  aktivaTidakLancarLainnya: number;
  totalAktivaTidakLancar: number;

  // JUMLAH AKTIVA
  totalAktiva: number;

  // 3. KEWAJIBAN LANCAR (Current Liabilities)
  hutangUsaha: number;
  hutangBankJangkaPendek: number;
  kewajibanLancarLainnya: number;
  totalKewajibanLancar: number;

  // 4. KEWAJIBAN TIDAK LANCAR (Non-Current Liabilities)
  hutangBankJangkaPanjang: number;
  kewajibanTidakLancarLainnya: number;
  totalKewajibanTidakLancar: number;

  // JUMLAH KEWAJIBAN
  totalKewajiban: number;

  // 5. EKUITAS (Shareholders' Equity)
  modalSaham: number;
  saldoLaba: number; // Retained Earnings
  dividenTahunIni: number;
  ekuitasLainLain: number;
  totalEkuitas: number;

  // JUMLAH PASIVA (Kewajiban + Ekuitas)
  totalKewajibanDanEkuitas: number;

  // Integritas Neraca
  selisihNeraca: number; // Check Math = 0
  neracaSeimbang: boolean;

  // MODAL KERJA & CASH CONVERSION CYCLE
  nwc: number; // Total Aktiva Lancar - Total Kewajiban Lancar
  nwcOperational: number; // (Piutang + Persediaan + Aktiva Lancar Lain) - (Hutang Usaha + Kewajiban Lancar Lain)
  deltaNWC: number; // Perubahan NWC Operasional (NWC_t - NWC_{t-1})
  deltaNWCMethod?: 'standard' | 'incremental' | 'guardrail';
  isNwcSpikeWarning?: boolean;
  nwcToEbitRatio?: number; // % terhadap EBIT
  nwcWarningMessage?: string;
  dso: number; // Days Sales Outstanding
  dio: number; // Days Inventory Outstanding
  dpo: number; // Days Payable Outstanding
  cashConversionCycle: number; // CCC = DSO + DIO - DPO

  // ARUS KAS DERIVATIF (Cash Flow Roll-forward)
  operatingCashFlow: number;
  investingCashFlow: number;
  financingCashFlow: number;
  netCashChange: number;

  // RASIO KEUANGAN & LIKUIDITAS
  currentRatio: number;
  quickRatio: number;
  cashRatio: number;
  debtToEquityRatio: number; // DER = Total Kewajiban / Total Ekuitas
  derTaxThreshold: number; // Batas PMK 169 = 4.0x
  isDerCompliant: boolean; // DER <= 4.0
  debtToAssetRatio: number; // DAR %
  returnOnAssets: number; // ROA %
  returnOnEquity: number; // ROE %
}

export interface ProformaBalanceSheetScenario {
  scenarioName: 'Base Case' | 'Optimistis' | 'Pesimistis';
  years: ProformaBalanceSheetYear[]; // T to T+4
  baseYearData: ProformaBalanceSheetYear; // Basis T-1
  avgDSO: number;
  avgDIO: number;
  avgDPO: number;
  avgCCC: number;
  cagrTotalAktiva: number;
  cagrTotalEkuitas: number;
  maxDER: number;
  minCurrentRatio: number;
}

export interface ProformaBalanceSheetTaxAuditTrail {
  dasarHukum: string[];
  pmk169DERAnalysis: string;
  pmk172WorkingCapitalAudit: string;
  spi330ConsistencyValidation: string;
  liquiditySolvencyConclusion: string;
  checklistItems: Array<{
    title: string;
    regulation: string;
    status: 'compliant' | 'warning' | 'info';
    metricValue: string;
    ruleThreshold: string;
    auditNote: string;
  }>;
}

export interface ProformaBalanceSheetResult {
  baseYear: number;
  useNwcSafetyGuard: boolean;
  historicalWorkingCapitalBaselines: {
    avgDSO: number;
    avgDIO: number;
    avgDPO: number;
    avgCCC: number;
    avgCurrentRatio: number;
    avgDER: number;
    avgCapexPercent: number;
    latestYear: number;
  };
  workingCapitalConfig: ProformaWorkingCapitalConfig;
  fixedAssetsConfig: ProformaFixedAssetsConfig;
  financingConfig: ProformaFinancingConfig;
  baseCase: ProformaBalanceSheetScenario;
  optimistic: ProformaBalanceSheetScenario;
  pessimistic: ProformaBalanceSheetScenario;
  taxAuditTrail: ProformaBalanceSheetTaxAuditTrail;
}
