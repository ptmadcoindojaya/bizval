import { NeracaYearData } from './financial';
import { RevenueDriverConfig } from './projection';
import {
  ProformaCostDriversConfig,
  ProFormaIncomeStatementResult,
} from './proformaIncome';
import {
  ProformaBalanceSheetSavedConfig,
  ProformaBalanceSheetResult,
} from './proformaBalanceSheet';
import {
  Pmk79JenisNilaiCode,
  Pmk79PenggunaanHasilCode,
} from '../data/pmk79Pasal5Data';
import { Se2BusinessClassificationState } from '../data/se2Pj2026BusinessMatrix';
import {
  Stage4BaseApproachMode,
  Stage4SavedConfig,
  ValuationMethod,
  ValuationScenarioName,
} from './dcfValuation';
import {
  BookValueBasis,
  IndividualTaxScheme,
  TaxBracketProgression,
  TaxLiabilityResult,
  TaxSubjectType,
} from '../tools/taxCalculations';

export interface BalanceSheetData {
  // Aset Lancar
  kasDanSetaraKas: number;
  piutangUsaha: number;
  persediaan: number;
  asetLancarLainnya: number;
  // Aset Tidak Lancar
  asetTetapNeto: number;
  asetTidakLancarLainnya: number;
  // Liabilitas Jangka Pendek
  utangUsaha: number;
  utangBankJangkaPendek: number;
  liabilitasJangkaPendekLainnya: number;
  // Liabilitas Jangka Panjang
  utangBankJangkaPanjang: number;
  liabilitasJangkaPanjangLainnya: number;
  // Ekuitas
  modalSaham: number;
  saldoLaba: number;
  komponenEkuitasLainnya: number;
}

export interface IncomeStatementData {
  pendapatanUsaha: number;
  bebanPokokPenjualan: number;
  bebanUsaha: number;
  penyusutanDanAmortisasi: number;
  bebanBunga: number;
  pendapatanBebanLainNeto: number;
  bebanPajakPenghasilan: number;
}

export interface HistoricalYearRecord {
  year: number;
  balanceSheet: BalanceSheetData;
  incomeStatement: IncomeStatementData;
}

export interface ComputedYearMetrics {
  year: number;
  totalAsetLancar: number;
  totalAsetTidakLancar: number;
  totalAset: number;
  totalLiabilitasPendek: number;
  totalLiabilitasPanjang: number;
  totalLiabilitas: number;
  totalEkuitas: number;
  totalLiabilitasDanEkuitas: number;
  balanceDiff: number;
  isBalanced: boolean;
  totalUtangBerbunga: number;
  labaKotor: number;
  ebitda: number;
  ebit: number;
  ebt: number;
  labaBersih: number;
  grossMarginPct: number;
  ebitdaMarginPct: number;
  netMarginPct: number;
  roePct: number;
  roaPct: number;
  currentRatio: number;
  debtToEquity: number;
  revenueGrowthPct: number | null;
}

export interface AnomalyCheckItem {
  id: string;
  year?: number;
  severity: 'info' | 'warning' | 'critical';
  code: string;
  title: string;
  message: string;
}

export interface Stage1Data {
  rawPasteText: string;
  targetTranscriptYear?: number;
  unitScale: 'satuan' | 'ribuan' | 'jutaan';
  neracaYears?: NeracaYearData[];
  historicalYears: HistoricalYearRecord[];
  parserWarnings: string[];
  lastParseMessage?: string;
  lastParsedAt?: string;
}

export interface KluProfile {
  code: string;
  name: string;
  sector: string;
  typicalGrossMarginRange: [number, number];
  typicalEbitdaMarginRange: [number, number];
  typicalPerMedian: number;
  typicalPbvMedian: number;
  typicalEvEbitdaMedian: number;
  unleveredBeta: number;
  sectorGrowthByYear: Record<number, number>;
  macroDrivers: string[];
  taxRiskNotes: string[];
}

export interface MacroYearSnapshot {
  year: number;
  gdpGrowthNationalPct: number;
  inflationPct: number;
  biRatePct: number;
  usdIdrAvg: number;
  govtBond10YPct: number;
  equityRiskPremiumPct: number;
  sectorGrowthPct: number;
}

export type CostOfCapitalActiveMethod = 'bizval' | 'diskonto_michael';
export type DiskontoMichaelBasis = 'auto' | 'dam' | 'idn';
export type DiskontoMichaelCrpBasis = 'crp' | 'ds';
export type DiskontoMichaelGrowthMode = 'kons' | 'mod' | 'atas';

export interface DiskontoMichaelWaraItem {
  label: string;
  value: number;
  ratePct: number;
}

export interface DiskontoMichaelConfig {
  basis: DiskontoMichaelBasis;
  crpBasis: DiskontoMichaelCrpBasis;
  dsExcluded: boolean;
  growthMode: DiskontoMichaelGrowthMode;
  peerOverrides: Record<string, boolean>;
  srpPct: number;
  srpReason: string;
  waraItems?: DiskontoMichaelWaraItem[];
}

export interface CostOfCapitalConfig {
  activeMethod?: CostOfCapitalActiveMethod;
  erpBasis: 'rating' | 'cds';
  kdSource: 'seki_ki' | 'seki_kmk' | 'implied_8a' | 'manual';
  capitalStructureSource: 'historical_t_minus_1' | 'manual';
  corporateTaxRatePct?: number;
  riskFreeRateOverridePct?: number;
  erpOverridePct?: number;
  unleveredBetaOverride?: number;
  betaLeveredOverride?: number;
  sizePremiumPct: number;
  specificCompanyRiskPct: number;
  kdPreTaxOverridePct?: number;
  debtWeightOverridePct?: number; // Wd (%) when capitalStructureSource === 'manual'
  autoSyncToStages3And4: boolean;
  diskontoMichael?: DiskontoMichaelConfig;
}

export interface Stage2Data {
  kluCode: string;
  customKluName?: string;
  valuationYear: number;
  sekiSectorId?: number;
  damodaranSector?: string;
  macroOverride?: Partial<MacroYearSnapshot>;
  costOfCapitalConfig?: CostOfCapitalConfig;
  se2Classification?: Se2BusinessClassificationState;
  analystMacroNotes: string;
}

export interface ProjectionAssumptions {
  projectionHorizonYears: number; // default 5
  revenueGrowthRates: number[]; // % per year, length 5
  cogsPctOfRevenue: number;
  opexPctOfRevenue: number;
  depreciationPctOfFixedAssets: number;
  capexPctOfRevenue: number;
  effectiveTaxRatePct: number; // default 22% PPh Badan
  arDays: number;
  inventoryDays: number;
  apDays: number;
  dividendPayoutRatioPct: number;
  interestRateOnDebtPct: number;
  terminalGrowthRatePct: number;
}

export interface ProFormaYearRow {
  year: number;
  pendapatan: number;
  hpp: number;
  labaKotor: number;
  bebanUsaha: number;
  penyusutan: number;
  ebitda: number;
  ebit: number;
  bebanBunga: number;
  ebt: number;
  pajak: number;
  labaBersih: number;
  capex: number;
  nwc: number;
  deltaNwc: number;
  fcff: number;
  kasAkhir: number;
  piutangAkhir: number;
  persediaanAkhir: number;
  asetTetapAkhir: number;
  totalAset: number;
  utangUsahaAkhir: number;
  utangBerbungaAkhir: number;
  totalLiabilitas: number;
  totalEkuitas: number;
  balanceDiff: number;
}

export interface Stage3Data {
  assumptions: ProjectionAssumptions;
  revenueDrivers?: RevenueDriverConfig;
  proformaIncomeDrivers?: ProformaCostDriversConfig;
  proformaIncomeResult?: ProFormaIncomeStatementResult;
  proformaBalanceSheetConfig?: ProformaBalanceSheetSavedConfig;
  proformaBalanceSheetResult?: ProformaBalanceSheetResult;
}

export interface ValuationInputs {
  // WACC / DCF Parameters
  riskFreeRatePct: number;
  equityRiskPremiumPct: number;
  countryRiskPremiumPct?: number;
  betaLevered: number;
  sizePremiumPct: number;
  specificCompanyRiskPct: number;
  costOfDebtPreTaxPct: number;
  targetDebtWeightPct: number;
  terminalMethod: 'gordon' | 'exit_multiple';
  exitEvEbitdaMultiple: number;
  // Market Multiples
  peerPerMultiple: number;
  peerPbvMultiple: number;
  peerEvEbitdaMultiple: number;
  // Adjusted NAV
  fixedAssetRevaluationAdjustment: number;
  nonOperatingAssetAdjustment: number;
  contingentLiabilityAdjustment: number;
  // Weights (must sum to 100)
  weightDcfPct: number;
  weightMultiplesPct: number;
  weightNavPct: number;
  // Valuation Discounts / Premiums
  controlPremiumPct: number;
  dlomPct: number; // Discount for Lack of Marketability
  // Share structure
  totalIssuedShares: number;
}

export interface ValuationResult {
  costOfEquityPct: number;
  costOfDebtAfterTaxPct: number;
  waccPct: number;
  pvExplicitFcff: number;
  terminalValue: number;
  pvTerminalValue: number;
  dcfEnterpriseValue: number;
  netDebt: number;
  dcfEquityValue: number;
  multiplesPerValue: number;
  multiplesPbvValue: number;
  multiplesEvEbitdaEquityValue: number;
  multiplesBlendedEquityValue: number;
  bookEquityLatest: number;
  adjustedNavEquityValue: number;
  indicatedEquityBeforeAdj: number;
  controlAdjustmentAmount: number;
  dlomAdjustmentAmount: number;
  finalFairMarketValueEquity: number;
  fairValuePerShare: number;
  totalIssuedShares: number;
  parValuePerShare: number;
  bookValuePerShare: number;
  priceToBookRatio: number;
  sharesTransferred: number;
  ownershipTransferredPct: number;
  fairValueTransferredPortion: number;
  sensitivityMatrix: Array<{
    waccPct: number;
    valuesByGrowth: Array<{ terminalGrowthPct: number; equityValue: number }>;
  }>;
  // Extended Stage 4A & 4B Waterfall metadata
  activeApproachMode?: Stage4BaseApproachMode;
  activeDcfMethod?: ValuationMethod;
  activeScenario?: ValuationScenarioName;
  terminalValuePctOfTotal?: number;
  dlocPctApplied?: number;
  dlomPctApplied?: number;
  marketableMinorityValue?: number;
  totalEffectiveDiscountPct?: number;
  isFloorSptActive?: boolean;
  floorValuePerShare?: number;
}

export interface Stage4Data {
  inputs: ValuationInputs;
  config?: Stage4SavedConfig;
}

export type TaxPayerCategory =
  | 'wp_badan_non_bursa'
  | 'wp_op_non_bursa'
  | 'saham_bursa_final'
  | 'wpln_pasal_26';

export type ShareAcquisitionCostBasis = 'par_value' | 'equity_book_value' | 'custom';

export interface TaxCapitalGainInputs {
  taxpayerCategory: TaxPayerCategory;
  sharesTransferred: number;
  acquisitionCostPerShare: number; // Harga perolehan / nominal historis / nilai buku
  reportedTransactionPricePerShare: number; // Harga jual yang dilaporkan WP
  sellingCosts: number;
  customPphRatePct?: number;
  useValuationFairValueAsTaxBase: boolean;
  // Extended Stage 5 deterministic options (adopted from taxCalculations.ts)
  bookValueBasis?: BookValueBasis;
  corporateTaxRatePct?: number; // default 22%
  isArticle31EEligible?: boolean; // fasilitas diskon 50% PPh Badan Pasal 31E
  individualScheme?: IndividualTaxScheme; // PROGRESIF_PASAL_17 | FINAL_PP55_05 | FLAT_MARGINAL
  individualFlatRatePct?: number; // default 35%
}

export interface TaxCapitalGainResult {
  ownershipTransferredPct: number;
  fairMarketValueTransferred: number;
  reportedTransactionValue: number;
  valuationGapAmount: number; // Selisih Nilai Wajar vs Harga Dilaporkan (indikasi koreksi fiskal / transfer pricing)
  valuationGapPct: number;
  totalAcquisitionCost: number;
  capitalGainReported: number;
  capitalGainBasedOnFmv: number;
  taxBaseUsed: number;
  effectiveTaxRatePct: number;
  taxRuleReference: string;
  estimatedPphReported: number;
  estimatedPphBasedOnFmv: number;
  potentialTaxUnderpayment: number; // Potensi koreksi PPh terutang
  // Extended Stage 5 granular per-share & taxCalculations outputs
  bookValueBasisUsed: BookValueBasis;
  fairValuePerShareUsed: number;
  acquisitionCostPerShareUsed: number;
  reportedPricePerShareUsed: number;
  valuationGapPerShare: number;
  gainPerShareBasedOnFmv: number;
  gainPerShareReported: number;
  gainPercentageBasedOnFmv: number;
  isGainBasedOnFmv: boolean;
  taxSubjectType: TaxSubjectType;
  corporateTaxRatePct: number;
  isArticle31EEligible: boolean;
  individualScheme: IndividualTaxScheme;
  individualFlatRatePct: number;
  bracketsProgressionFmv: TaxBracketProgression[];
  bracketsProgressionReported: TaxBracketProgression[];
  taxRegimeExplanation: string;
  taxAuditNarrative: string;
  legacyTaxLiabilityResult: TaxLiabilityResult;
}

export interface Stage5Data {
  inputs: TaxCapitalGainInputs;
  lastComputedSummary?: {
    computedAt: string;
    fairValuePerShare: number;
    fairMarketValueTransferred: number;
    capitalGainBasedOnFmv: number;
    estimatedPphBasedOnFmv: number;
    potentialTaxUnderpayment: number;
    effectiveTaxRatePct: number;
  };
}

export interface ReportSection {
  id: string;
  title: string;
  content: string;
}

export type KkpnComparisonBasis = 'book_value_stage5' | 'reported_tx_stage5' | 'custom';

export interface KkpnAdminConfig {
  nomorSppn: string;
  tanggalSppn: string;
  tanggalKkpn: string;
  kotaKkpn: string;
  kanwilDjp: string;
  namaUnitKerja: string;
  alamatUnitKerja: string;
  nopObjek: string;
  supervisorName: string;
  supervisorNip: string;
  ketuaTimName: string;
  ketuaTimNip: string;
  anggotaTimName: string;
  anggotaTimNip: string;
  pejabatMengetahuiJabatan?: string;
  pejabatMengetahuiName?: string;
  pejabatMengetahuiNip?: string;
  uppnLevel?: 'kpp' | 'kanwil' | 'kpdjp';
  sumberDataText: string;
  asumsiPembatasText: string;
  bagianVComparisonBasis: KkpnComparisonBasis;
  customWpComparisonValueRp?: number;
  jenisPelaksanaanPenilaian?: 'kantor' | 'lapangan';
}

export interface Stage6Data {
  reportNumber: string;
  valuationPurpose: string;
  valuationDate: string;
  appraiserTeam: string;
  executiveSummary: string;
  sections: ReportSection[];
  complianceNotes: string[];
  lastGeneratedAt?: string;
  kkpnAdmin?: KkpnAdminConfig;
}

export type AhuRelatedPartyBasis = 'kepemilikan' | 'penguasaan' | 'hubungan_keluarga';

export interface AhuBeneficialOwnerSummary {
  namaLengkap: string;
  hubunganBo: string;
  nomorIdentitas?: string;
  npwp?: string;
  alamat?: string;
}

export interface AhuLegalMetadata {
  sourceFilename?: string;
  idPerseroan?: string;
  namaPerseroan?: string;
  bentukBadan?: string;
  npwpBadan?: string;
  jenisModal?: string;
  alamatPerseroan?: string;
  nomorSk1?: string;
  tanggalSk1?: string;
  namaNotaris1?: string;
  nomorSk2?: string;
  tanggalSk2?: string;
  namaNotaris2?: string;
  modalDasarTotal?: number;
  modalDasarLembar?: number;
  hargaPerLembar?: number;
  modalDitempatkanLembar?: number;
  modalDisetorTotal?: number;
  beneficialOwners?: AhuBeneficialOwnerSummary[];
}

export type AhuHighlightRole = 'menyerahkan' | 'menerima';

export interface AhuShareholderEntity {
  id: string;
  nama_pemegang_saham: string;
  alamat: string;
  npwp: string;
  // Data Akta 1 (Sebelum Perubahan)
  nomor_akta_1: string;
  tanggal_akta_1: string;
  jabatan_1?: string;
  jumlah_saham_1: number | '';
  nilai_modal_1: number | '';
  persentase_1: number | string;
  // Data Akta 2 (Saat Perubahan)
  nomor_akta_2: string;
  tanggal_akta_2: string;
  jabatan_2?: string;
  jumlah_saham_2: number | '';
  nilai_modal_2: number | '';
  persentase_2: number | string;
  /** Penanda sorotan warna lembut pada tabel pratinjau/cetak/LPn untuk pihak yang transaksinya diuji */
  isHighlighted?: boolean;
  /** Peran sorotan pihak transaksi saham: menyerahkan (melepas) atau menerima */
  highlightRole?: AhuHighlightRole | null;
}

export interface AhuTransactionData {
  nomorAkta1: string;
  tanggalAkta1: string;
  nomorAkta2: string;
  tanggalAkta2: string;
  shareholders: AhuShareholderEntity[];
  relatedPartyBases?: AhuRelatedPartyBasis[];
  relatedPartyNotes?: string;
  /** Metadata legal ringkas dari dokumen AHU (notaris, SK, modal dasar, pemilik manfaat) */
  ahuMetadata?: AhuLegalMetadata;
  updatedAt?: string;
}

export interface CompanyMetadata {
  // Identitas Wajib Pajak (Subjek Pajak Pengalih Saham)
  taxpayerName: string;
  taxpayerNpwp: string;
  taxpayerCategory: TaxPayerCategory;
  taxpayerAddress: string;
  // Identitas Objek Pajak (Entitas / Saham yang Dialihkan)
  companyName: string;
  npwp: string;
  address: string;
  legalEntityType: 'PT Tertutup' | 'PT Tbk' | 'CV / Firma' | 'PMA';
  transactionDate: string; // dd/mm/yyyy
  valuationObjective: string;
  // Dasar Penilaian PMK Nomor 79 Tahun 2023 Pasal 5
  pmk79JenisNilaiCode: Pmk79JenisNilaiCode;
  pmk79JenisNilaiText: string;
  pmk79PenggunaanHasilCode: Pmk79PenggunaanHasilCode;
  pmk79PenggunaanHasilText: string;
  // Informasi Struktur Saham & Dasar Perolehan
  totalSharesOutstanding: number; // Total lembar saham beredar (100%)
  sharesOwnedOrTransferred: number; // Jumlah lembar saham dimiliki / dialihkan WP
  parValuePerShare: number; // Nilai nominal per lembar saham (Par Value, Rp)
  acquisitionCostBasis: ShareAcquisitionCostBasis; // Basis dasar perolehan untuk Tahap 5
  acquisitionCostPerShare: number; // Harga/dasar perolehan per lembar saham (Rp)
  // Periode Penilaian
  valuationYear: number; // Tahun Penilaian (T)
  lastSptYear: number; // Tahun SPT Terakhir yang Digunakan (T-1)
  // Klasifikasi KLU & Sinkronisasi SEKI + Damodaran
  kluCode: string;
  kluDescription: string;
  sekiSectorId: number;
  sekiSectorOverride: boolean;
  damodaranSector: string;
  damodaranSectorOverride: boolean;
}

export interface ValuationProject {
  id: string;
  createdAt: string;
  updatedAt: string;
  createdByUserId: string;
  createdByName: string;
  lastModifiedByName: string;
  metadata: CompanyMetadata;
  stage1: Stage1Data;
  stage2: Stage2Data;
  stage3: Stage3Data;
  stage4: Stage4Data;
  stage5: Stage5Data;
  stage6: Stage6Data;
  /** Data Transaksi AHU (Administrasi Hukum Umum) — terisolasi dari kalkulasi Tahap 1–5 */
  ahuData?: AhuTransactionData;
}
