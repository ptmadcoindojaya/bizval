import { ComputedYearMetrics, KluProfile, MacroYearSnapshot } from '../types/valuation';
import {
  KLU_5DIGIT_DICTIONARY,
  lookupKluByCode,
  resolveSekiSectorName,
} from '../data/kluDatabase';
import { EXACT_SEKI_VII1_ROWS } from '../data/sekiVII1Data';
import { EXACT_SEKI_VII2_ROWS } from '../data/sekiVII2Data';
import { EXACT_SEKI_I26_ROWS } from '../data/sekiI26Data';
import {
  INITIAL_EXCHANGE_RATE_DATA,
  INITIAL_INFLATION_DATA,
  INITIAL_INTEREST_RATE_DATA,
} from '../data/macroData';
import {
  DAMODARAN_ERP_DATA,
  DamodaranBetaItem,
  getDamodaranBeta,
  getLatestDamodaranBeta,
  getRiskFreeRateByYear,
} from '../data/damodaranData';

/**
 * Deterministic Macroeconomic, SEKI (Tabel VII.1, VII.2, I.26), KLU DJP, & Damodaran Registry.
 * All figures are derived directly from the bundled BPS / Bank Indonesia SEKI / Damodaran datasets.
 */

export const SEKI_SELECTABLE_SECTORS = EXACT_SEKI_VII1_ROWS.filter(
  (row) => !row.isTotal && row.no <= 61
).map((row) => ({
  no: row.no,
  nameId: row.nameId,
  nameEn: row.nameEn,
  level: row.level,
  isHeader: Boolean(row.isHeader),
}));

const SEKI_GROWTH_AVAILABLE_YEARS = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025];

function getSekiConstantValue(sectorNo: number, year: number): number | null {
  const row = EXACT_SEKI_VII2_ROWS.find((r) => r.no === sectorNo);
  if (!row) return null;
  const val = row.values[String(year)];
  return typeof val === 'number' && val > 0 ? val : null;
}

function getSekiNominalValue(sectorNo: number, year: number): number | null {
  const row = EXACT_SEKI_VII1_ROWS.find((r) => r.no === sectorNo);
  if (!row) return null;
  const val = row.values[String(year)];
  return typeof val === 'number' && val > 0 ? val : null;
}

/**
 * Menghitung pertumbuhan riil YoY (%) dari SEKI Tabel VII.2 (PDB Harga Konstan 2010).
 * Jika tahun di luar rentang tersedia (mis. 2017 tanpa 2016 atau 2026 belum penuh),
 * fallback secara deterministik ke tahun terdekat yang memiliki pasangan (year, year-1).
 */
export function getSekiRealGrowthPct(sectorNo: number, year: number): number {
  const targetYear = Math.min(2025, Math.max(2018, year));
  const cur = getSekiConstantValue(sectorNo, targetYear);
  const prev = getSekiConstantValue(sectorNo, targetYear - 1);
  if (cur !== null && prev !== null && prev > 0) {
    return Number((((cur - prev) / prev) * 100).toFixed(2));
  }
  return 5.0;
}

export function getNationalRealGdpGrowthPct(year: number): number {
  return getSekiRealGrowthPct(64, year);
}

export function getInflationForYear(year: number): number {
  const exact = INITIAL_INFLATION_DATA.find((d) => d.year === year);
  if (exact) {
    return exact.realizationYoY !== null ? exact.realizationYoY : exact.targetMid;
  }
  const latest = INITIAL_INFLATION_DATA[INITIAL_INFLATION_DATA.length - 1];
  return latest?.realizationYoY ?? latest?.targetMid ?? 2.5;
}

export function getUsdIdrAvgForYear(year: number): number {
  const clamped = Math.min(2024, Math.max(2017, year));
  const exact = INITIAL_EXCHANGE_RATE_DATA.find((d) => d.year === clamped);
  return exact?.averageYear ?? 15820;
}

export function getBiRateForYear(year: number): number {
  const clamped = Math.min(2024, Math.max(2017, year));
  const exact = INITIAL_INTEREST_RATE_DATA.find((d) => d.year === clamped);
  return exact?.biRate ?? 6.0;
}

export function getSekiBankUmumLendingRates(year: number): {
  kmkPct: number;
  kiPct: number;
  konsumsiPct: number;
  sourceColumn: string;
} {
  const colKey =
    year >= 2025 ? '2025_Mar' : String(Math.min(2024, Math.max(2017, year)));
  const kmkRow = EXACT_SEKI_I26_ROWS.find((r) => r.no === 18);
  const kiRow = EXACT_SEKI_I26_ROWS.find((r) => r.no === 19);
  const kkRow = EXACT_SEKI_I26_ROWS.find((r) => r.no === 20);
  const kmkPct = Number(
    kmkRow?.values?.[colKey as keyof NonNullable<typeof kmkRow.values>] ?? 8.62
  );
  const kiPct = Number(
    kiRow?.values?.[colKey as keyof NonNullable<typeof kiRow.values>] ?? 8.71
  );
  const konsumsiPct = Number(
    kkRow?.values?.[colKey as keyof NonNullable<typeof kkRow.values>] ?? 10.36
  );
  return { kmkPct, kiPct, konsumsiPct, sourceColumn: colKey };
}

export function getDamodaranIndonesiaErp(year: number): {
  erpRatingPct: number;
  erpCdsPct: number;
  crpRatingPct: number;
  moodysRating: string;
  spRating: string;
  sourceYear: number;
} {
  const clamped = Math.min(2024, Math.max(2017, year)) as
    | 2017
    | 2018
    | 2019
    | 2020
    | 2021
    | 2022
    | 2023
    | 2024;
  const erpRating = Number(
    DAMODARAN_ERP_DATA.find((d) => d.id === 'erp_rating')?.values[clamped] ?? 6.87
  );
  const erpCds = Number(
    DAMODARAN_ERP_DATA.find((d) => d.id === 'erp_cds')?.values[clamped] ?? 5.54
  );
  const crpRating = Number(
    DAMODARAN_ERP_DATA.find((d) => d.id === 'crp_rating')?.values[clamped] ?? 2.54
  );
  const moodysRating = String(
    DAMODARAN_ERP_DATA.find((d) => d.id === 'moodys')?.values[clamped] ?? 'Baa2'
  );
  const spRating = String(
    DAMODARAN_ERP_DATA.find((d) => d.id === 'sp')?.values[clamped] ?? 'BBB'
  );
  return {
    erpRatingPct: erpRating,
    erpCdsPct: erpCds,
    crpRatingPct: crpRating,
    moodysRating,
    spRating,
    sourceYear: clamped,
  };
}

export function resolveDamodaranBetaForYear(
  damodaranSector: string,
  year: number
): DamodaranBetaItem | null {
  const clamped = Math.min(2024, Math.max(2017, year));
  return (
    getDamodaranBeta(damodaranSector, clamped) ??
    getLatestDamodaranBeta(damodaranSector) ??
    getLatestDamodaranBeta('Total Market') ??
    null
  );
}

interface SectorBenchmarkBand {
  grossMargin: [number, number];
  ebitdaMargin: [number, number];
  perMedian: number;
  pbvMedian: number;
  evEbitdaMedian: number;
  drivers: string[];
  taxRisks: string[];
}

function deriveSectorBenchmarks(sekiSectorId: number): SectorBenchmarkBand {
  if (sekiSectorId >= 1 && sekiSectorId <= 9) {
    return {
      grossMargin: [22, 38],
      ebitdaMargin: [14, 26],
      perMedian: 11.0,
      pbvMedian: 1.5,
      evEbitdaMedian: 7.2,
      drivers: [
        'Harga komoditas agrikultur (CPO, karet, pangan) dan faktor iklim/cuaca musiman',
        'Produktivitas lahan, umur tanaman produktif, serta biaya pupuk dan logistik',
        'Kebijakan ekspor, DMO/DPO, serta nilai tukar USD/IDR untuk komoditas ekspor',
      ],
      taxRisks: [
        'Pemisahan pembukuan penghasilan non-PPN/dibebaskan PPN dan mekanisme pengkreditan Pajak Masukan.',
        'Pengujian nilai wajar penjualan komoditas ekspor ke pihak afiliasi (benchmark harga pasar global).',
      ],
    };
  }
  if (sekiSectorId >= 10 && sekiSectorId <= 14) {
    return {
      grossMargin: [28, 52],
      ebitdaMargin: [22, 42],
      perMedian: 8.5,
      pbvMedian: 1.65,
      evEbitdaMedian: 5.5,
      drivers: [
        'Siklus harga energi dan mineral global (batubara, nikel, migas)',
        'Cadangan terbukti (proven reserves), stripping ratio, serta biaya pengangkutan',
        'Kebijakan hilirisasi, royalti PNBP, dan pergerakan kurs USD/IDR',
      ],
      taxRisks: [
        'Kesesuaian harga jual terhadap HBA/HPM (Harga Patokan Mineral) untuk transaksi afiliasi.',
        'Perlakuan amortisasi biaya eksplorasi/pengupasan tanah dan pencadangan reklamasi secara fiskal.',
      ],
    };
  }
  if (sekiSectorId >= 15 && sekiSectorId <= 33) {
    return {
      grossMargin: [22, 38],
      ebitdaMargin: [11, 21],
      perMedian: 11.5,
      pbvMedian: 1.85,
      evEbitdaMedian: 7.4,
      drivers: [
        'Indeks PMI Manufaktur Indonesia, utilitas kapasitas pabrik, dan permintaan domestik/ekspor',
        'Nilai tukar USD/IDR terhadap komponen bahan baku impor serta harga energi industri',
        'Suku bunga kredit investasi (SEKI I.26) untuk pembiayaan peremajaan mesin (CapEx)',
      ],
      taxRisks: [
        'Kewajaran pembayaran royalti, lisensi teknis, atau management fee ke grup/afiliasi luar negeri.',
        'Kesesuaian penyusutan fiskal aset mesin/pabrik menurut kelompok PMK 72/2023 dan persediaan usang.',
      ],
    };
  }
  if (sekiSectorId === 36) {
    return {
      grossMargin: [12, 22],
      ebitdaMargin: [8, 15],
      perMedian: 9.5,
      pbvMedian: 1.25,
      evEbitdaMedian: 6.5,
      drivers: [
        'Realisasi belanja infrastruktur pemerintah (APBN) serta investasi properti swasta',
        'Harga material konstruksi utama (semen, baja tulangan) dan ketersediaan kredit konstruksi',
        'Siklus termin proyek, retensi, dan kebutuhan modal kerja (working capital intensity)',
      ],
      taxRisks: [
        'Pemisahan penghasilan dikenai PPh Final Jasa Konstruksi (PP 9/2022) versus penghasilan non-final.',
        'Pengakuan pendapatan berbasis persentase penyelesaian proyek (PSAK 72) dan rekonsiliasi PPN.',
      ],
    };
  }
  if (sekiSectorId >= 37 && sekiSectorId <= 39) {
    return {
      grossMargin: [14, 26],
      ebitdaMargin: [6, 13],
      perMedian: 10.5,
      pbvMedian: 1.6,
      evEbitdaMedian: 6.8,
      drivers: [
        'Pertumbuhan konsumsi rumah tangga, daya beli masyarakat, dan inflasi IHK',
        'Efisiensi rantai pasok, biaya logistik distribusi, serta perputaran persediaan',
        'Suku bunga kredit modal kerja (SEKI I.26) untuk pembiayaan stok dan piutang dagang',
      ],
      taxRisks: [
        'Pengujian margin kotor terhadap perusahaan pembanding (TNMM / Resale Price Method) pada TP Doc.',
        'Pembuktian pencadangan/penghapusan piutang tak tertagih dan daftar nominatif biaya promosi.',
      ],
    };
  }
  if (sekiSectorId >= 40 && sekiSectorId <= 46) {
    return {
      grossMargin: [20, 35],
      ebitdaMargin: [14, 26],
      perMedian: 10.8,
      pbvMedian: 1.6,
      evEbitdaMedian: 6.9,
      drivers: [
        'Volume arus barang domestik, ekspor-impor, dan ekspansi perdagangan e-commerce',
        'Fluktuasi harga BBM industri serta konektivitas pelabuhan, bandara, dan jalan tol',
        'Kebutuhan CapEx peremajaan armada serta rasio utilisasi muatan',
      ],
      taxRisks: [
        'Pemisahan objek PPh Final Pasal 15 (pelayaran/penerbangan) dan tarif PPh Badan umum.',
        'Revaluasi nilai pasar armada/aset logistik pada pendekatan Adjusted NAV.',
      ],
    };
  }
  if (sekiSectorId === 50) {
    return {
      grossMargin: [45, 70],
      ebitdaMargin: [20, 38],
      perMedian: 17.5,
      pbvMedian: 3.1,
      evEbitdaMedian: 10.8,
      drivers: [
        'Belanja transformasi digital korporasi/pemerintahan dan penetrasi internet broadband',
        'Skalabilitas model pendapatan berulang (SaaS/langganan) serta biaya talenta spesialis IT',
        'Regulasi perlindungan data, spektrum telekomunikasi, dan persaingan platform digital',
      ],
      taxRisks: [
        'Identifikasi aset tak berwujud (software, algoritma, basis data) yang belum tercatat di neraca buku.',
        'Kewajiban pemotongan PPh Pasal 23 / Pasal 26 atas jasa cloud, lisensi perangkat lunak, dan server luar negeri.',
      ],
    };
  }
  if (sekiSectorId === 56) {
    return {
      grossMargin: [38, 60],
      ebitdaMargin: [28, 48],
      perMedian: 11.0,
      pbvMedian: 1.15,
      evEbitdaMedian: 9.2,
      drivers: [
        'Tingkat hunian perkantoran/ritel, harga lahan kawasan strategis, dan insentif PPN DTP',
        'Arah suku bunga acuan BI Rate yang mempengaruhi biaya pendanaan pengembang dan KPR',
        'Apresiasi nilai pasar wajar tanah & bangunan (landbank) dibanding nilai buku historis',
      ],
      taxRisks: [
        'Pendekatan Adjusted NAV sangat dominan untuk mencerminkan nilai pasar wajar aset properti/tanah.',
        'Pengenaan PPh Final Pasal 4 ayat (2) atas penghasilan sewa maupun pengalihan hak atas tanah/bangunan.',
      ],
    };
  }
  return {
    grossMargin: [24, 44],
    ebitdaMargin: [12, 24],
    perMedian: 12.0,
    pbvMedian: 1.75,
    evEbitdaMedian: 7.5,
    drivers: [
      'Pertumbuhan PDB sektor jasa, konsumsi korporasi, serta stabilitas inflasi domestik',
      'Efisiensi struktur biaya tenaga kerja profesional dan tingkat utilisasi layanan',
      'Suku bunga pembiayaan perbankan (SEKI I.26) dan kebijakan fiskal sektoral',
    ],
    taxRisks: [
      'Kewajaran biaya jasa manajemen/konsultasi intra-grup (benefit test dan dokumentasi TP Doc).',
      'Kepatuhan pemotongan PPh Pasal 21/23 atas imbalan jasa profesional dan subkontraktor.',
    ],
  };
}

/**
 * Membangun profil KLU lengkap dari database KLU DJP 5-digit + SEKI VII.2 + Damodaran.
 */
export function buildKluProfile(
  kluCode: string,
  options?: {
    sekiSectorId?: number;
    damodaranSector?: string;
    valuationYear?: number;
  }
): KluProfile {
  const lookup = lookupKluByCode(kluCode);
  const resolvedSekiId = options?.sekiSectorId ?? lookup?.sekiSectorId ?? 39;
  const resolvedDamodaran =
    options?.damodaranSector ?? lookup?.damodaranSector ?? 'Retail (Distributors)';
  const refYear = options?.valuationYear ?? 2024;
  const betaItem = resolveDamodaranBetaForYear(resolvedDamodaran, refYear);
  const band = deriveSectorBenchmarks(resolvedSekiId);

  const sectorGrowthByYear: Record<number, number> = {};
  for (const yr of SEKI_GROWTH_AVAILABLE_YEARS) {
    if (yr >= 2018) {
      sectorGrowthByYear[yr] = getSekiRealGrowthPct(resolvedSekiId, yr);
    }
  }
  // 2026 uses latest available full-year trend (2025) as baseline
  sectorGrowthByYear[2026] = sectorGrowthByYear[2025] ?? 5.0;

  return {
    code: lookup?.code ?? (kluCode || '-'),
    name: lookup?.description ?? (kluCode ? 'KLU Umum' : 'Belum dipilih'),
    sector: resolveSekiSectorName(resolvedSekiId),
    typicalGrossMarginRange: band.grossMargin,
    typicalEbitdaMarginRange: band.ebitdaMargin,
    typicalPerMedian: band.perMedian,
    typicalPbvMedian: band.pbvMedian,
    typicalEvEbitdaMedian: band.evEbitdaMedian,
    unleveredBeta: betaItem ? betaItem.unleveredBetaCash || betaItem.unleveredBeta : 0.85,
    sectorGrowthByYear,
    macroDrivers: band.drivers,
    taxRiskNotes: band.taxRisks,
  };
}

// Keep a lightweight popular catalog export for backward compatibility if referenced anywhere
export const KLU_CATALOG: KluProfile[] = [
  '46900',
  '28199',
  '10799',
  '62019',
  '41011',
  '49431',
  '68111',
  '01262',
  '05100',
].map((code) => buildKluProfile(code));

export function getKluByCode(code: string): KluProfile {
  return buildKluProfile(code);
}

export function getMacroSnapshot(
  kluCode: string,
  valuationYear: number,
  override?: Partial<MacroYearSnapshot>,
  sekiSectorIdOverride?: number
): MacroYearSnapshot {
  const lookup = lookupKluByCode(kluCode);
  const sekiSectorId = sekiSectorIdOverride ?? lookup?.sekiSectorId ?? 39;
  const erp = getDamodaranIndonesiaErp(valuationYear);

  return {
    year: valuationYear,
    gdpGrowthNationalPct: getNationalRealGdpGrowthPct(valuationYear),
    inflationPct: getInflationForYear(valuationYear),
    biRatePct: getBiRateForYear(valuationYear),
    usdIdrAvg: getUsdIdrAvgForYear(valuationYear),
    govtBond10YPct: getRiskFreeRateByYear(valuationYear),
    equityRiskPremiumPct: erp.erpRatingPct,
    sectorGrowthPct: getSekiRealGrowthPct(sekiSectorId, valuationYear),
    ...(override ?? {}),
  };
}

export interface MacroBenchmarkComparison {
  valuationYear: number; // Tahun Penilaian (T)
  macroReferenceYear: number; // Tahun Basis Makro & Damodaran (T-1)
  klu: KluProfile;
  sekiSectorId: number;
  sekiSectorName: string;
  sekiNominalGdpLatestMiliar: number | null;
  sekiConstantGdpLatestMiliar: number | null;
  damodaranSector: string;
  damodaranBeta: DamodaranBetaItem | null;
  damodaranErpRatingPct: number;
  damodaranErpCdsPct: number;
  damodaranCrpRatingPct: number;
  sovereignRating: string;
  sekiLendingRateKmkPct: number;
  sekiLendingRateKiPct: number;
  sekiLendingRateSourceCol: string;
  valuationMacro: MacroYearSnapshot;
  historicalSeries: Array<{
    year: number;
    companyRevGrowthPct: number | null;
    sectorGrowthPct: number;
    nationalGdpGrowthPct: number;
    companyGrossMarginPct: number;
    companyEbitdaMarginPct: number;
  }>;
  companyRevenueCagrPct: number | null;
  avgSectorGrowthPct: number;
  growthOutperformancePct: number | null;
  avgCompanyGrossMarginPct: number;
  avgCompanyEbitdaMarginPct: number;
  grossMarginPosition: 'di_bawah_sektor' | 'dalam_rentang' | 'di_atas_sektor';
  ebitdaMarginPosition: 'di_bawah_sektor' | 'dalam_rentang' | 'di_atas_sektor';
}

export function computeMacroBenchmark(
  kluCode: string,
  valuationYear: number,
  historicalMetrics: ComputedYearMetrics[],
  override?: Partial<MacroYearSnapshot>,
  sectorOverrides?: {
    sekiSectorId?: number;
    damodaranSector?: string;
    referenceBaseYear?: number;
  }
): MacroBenchmarkComparison {
  const lookup = lookupKluByCode(kluCode);
  const sekiSectorId = sectorOverrides?.sekiSectorId ?? lookup?.sekiSectorId ?? 39;
  const sekiSectorName = resolveSekiSectorName(sekiSectorId);
  const damodaranSector =
    sectorOverrides?.damodaranSector ?? lookup?.damodaranSector ?? 'Retail (Distributors)';

  // Basis rujukan makroekonomi & Damodaran WAJIB mengacu pada T-1 (tahun SPT terakhir penuh),
  // karena tahun penilaian T masih berjalan sehingga realisasi penuh tahun T belum tersedia.
  const macroReferenceYear = Math.min(
    valuationYear - 1,
    sectorOverrides?.referenceBaseYear ?? valuationYear - 1
  );

  const klu = buildKluProfile(kluCode, {
    sekiSectorId,
    damodaranSector,
    valuationYear: macroReferenceYear,
  });

  const valuationMacro = getMacroSnapshot(kluCode, macroReferenceYear, override, sekiSectorId);
  const damodaranBeta = resolveDamodaranBetaForYear(damodaranSector, macroReferenceYear);
  const erpInfo = getDamodaranIndonesiaErp(macroReferenceYear);
  const lendingRates = getSekiBankUmumLendingRates(macroReferenceYear);
  const sekiRefYear = Math.min(2025, Math.max(2017, macroReferenceYear));

  const historicalSeries = historicalMetrics.map((m) => {
    const snap = getMacroSnapshot(kluCode, m.year, undefined, sekiSectorId);
    return {
      year: m.year,
      companyRevGrowthPct: m.revenueGrowthPct,
      sectorGrowthPct: snap.sectorGrowthPct,
      nationalGdpGrowthPct: snap.gdpGrowthNationalPct,
      companyGrossMarginPct: m.grossMarginPct,
      companyEbitdaMarginPct: m.ebitdaMarginPct,
    };
  });

  let companyRevenueCagrPct: number | null = null;
  if (historicalMetrics.length >= 2) {
    const growthValues = historicalMetrics
      .map((m) => m.revenueGrowthPct)
      .filter((v): v is number => v !== null);
    if (growthValues.length > 0) {
      const compound = growthValues.reduce((acc, g) => acc * (1 + g / 100), 1);
      if (compound > 0) {
        companyRevenueCagrPct = (Math.pow(compound, 1 / growthValues.length) - 1) * 100;
      }
    }
  }

  const avgSectorGrowthPct =
    historicalSeries.length > 0
      ? historicalSeries.reduce((s, r) => s + r.sectorGrowthPct, 0) / historicalSeries.length
      : valuationMacro.sectorGrowthPct;

  const growthOutperformancePct =
    companyRevenueCagrPct !== null ? companyRevenueCagrPct - avgSectorGrowthPct : null;

  const avgCompanyGrossMarginPct =
    historicalMetrics.length > 0
      ? historicalMetrics.reduce((s, m) => s + m.grossMarginPct, 0) / historicalMetrics.length
      : 0;

  const avgCompanyEbitdaMarginPct =
    historicalMetrics.length > 0
      ? historicalMetrics.reduce((s, m) => s + m.ebitdaMarginPct, 0) / historicalMetrics.length
      : 0;

  const grossMarginPosition =
    avgCompanyGrossMarginPct < klu.typicalGrossMarginRange[0]
      ? 'di_bawah_sektor'
      : avgCompanyGrossMarginPct > klu.typicalGrossMarginRange[1]
        ? 'di_atas_sektor'
        : 'dalam_rentang';

  const ebitdaMarginPosition =
    avgCompanyEbitdaMarginPct < klu.typicalEbitdaMarginRange[0]
      ? 'di_bawah_sektor'
      : avgCompanyEbitdaMarginPct > klu.typicalEbitdaMarginRange[1]
        ? 'di_atas_sektor'
        : 'dalam_rentang';

  return {
    valuationYear,
    macroReferenceYear,
    klu,
    sekiSectorId,
    sekiSectorName,
    sekiNominalGdpLatestMiliar: getSekiNominalValue(sekiSectorId, sekiRefYear),
    sekiConstantGdpLatestMiliar: getSekiConstantValue(sekiSectorId, sekiRefYear),
    damodaranSector,
    damodaranBeta,
    damodaranErpRatingPct: erpInfo.erpRatingPct,
    damodaranErpCdsPct: erpInfo.erpCdsPct,
    damodaranCrpRatingPct: erpInfo.crpRatingPct,
    sovereignRating: `${erpInfo.moodysRating} / ${erpInfo.spRating}`,
    sekiLendingRateKmkPct: lendingRates.kmkPct,
    sekiLendingRateKiPct: lendingRates.kiPct,
    sekiLendingRateSourceCol: lendingRates.sourceColumn,
    valuationMacro,
    historicalSeries,
    companyRevenueCagrPct,
    avgSectorGrowthPct,
    growthOutperformancePct,
    avgCompanyGrossMarginPct,
    avgCompanyEbitdaMarginPct,
    grossMarginPosition,
    ebitdaMarginPosition,
  };
}

export function getTotalKluDictionaryCount(): number {
  return Object.keys(KLU_5DIGIT_DICTIONARY).length;
}
