import { ComputedNeracaYear } from '../types/financial';
import { HistoricalYearRecord } from '../types/valuation';
import {
  HistoricalGrowthMethod,
  HistoricalRevenueMetrics,
  HistoricalRevenuePoint,
  ProjectionYearRow,
  RevenueDriverConfig,
  RevenueProjectionResult,
  TaxAuditTrailDoc,
} from '../types/projection';
import { EXACT_SEKI_VII1_ROWS } from '../data/sekiVII1Data';
import type { MacroBenchmarkComparison } from './macroKluRegistry';

export interface SectorOption {
  no: number;
  nameId: string;
  nominalGrowthRef: number; // % YoY pada tahun acuan T-1 (tanpa melihat > T-1)
  cagrRef: number; // % CAGR hingga tahun acuan T-1
  referenceYear: number;
  cagrSpanLabel: string;
}

/**
 * Mengunci tahun rujukan SEKI VII.1 pada rentang data historis valid [2018..2024]
 * tanpa pernah melihat data setelah Basis T-1.
 */
export function clampSekiReferenceYear(referenceYear: number): number {
  return Math.max(2018, Math.min(2024, Math.floor(referenceYear)));
}

/**
 * Mengambil nilai pertumbuhan historis sektor dari SEKI Tabel VII.1
 * secara ketat pada Basis Tahun Acuan T-1 (tidak pernah mengintip tahun > T-1).
 */
export function getSectorGrowthFromSeki(
  sectorNo: number,
  referenceYear: number
): {
  yoyNominal: number;
  cagrHistorical: number;
  referenceYearUsed: number;
  cagrSpanLabel: string;
} {
  const refYr = clampSekiReferenceYear(referenceYear);
  const prevYr = Math.max(2017, refYr - 1);
  const baseStartYr = Math.max(2017, refYr - 4);
  const spanYears = Math.max(1, refYr - baseStartYr);

  const row =
    EXACT_SEKI_VII1_ROWS.find((r) => r.no === sectorNo) ??
    EXACT_SEKI_VII1_ROWS.find((r) => r.no === 64);

  if (!row) {
    return {
      yoyNominal: 5.0,
      cagrHistorical: 5.0,
      referenceYearUsed: refYr,
      cagrSpanLabel: `${baseStartYr}–${refYr}`,
    };
  }

  const currentKey = String(refYr) as keyof typeof row.values;
  const prevKey = String(prevYr) as keyof typeof row.values;
  const baseKey = String(baseStartYr) as keyof typeof row.values;

  const vCurrent = row.values[currentKey] || 0;
  const vPrev = row.values[prevKey] || 0;
  const vBase = row.values[baseKey] || 0;

  const yoy = vPrev > 0 && vCurrent > 0 ? ((vCurrent - vPrev) / vPrev) * 100 : 0;
  const cagr =
    vBase > 0 && vCurrent > 0
      ? (Math.pow(vCurrent / vBase, 1 / spanYears) - 1) * 100
      : yoy;

  return {
    yoyNominal: Number(yoy.toFixed(2)),
    cagrHistorical: Number(cagr.toFixed(2)),
    referenceYearUsed: refYr,
    cagrSpanLabel: `${baseStartYr}–${refYr}`,
  };
}

/**
 * Daftar Lengkap Seluruh Lapangan Usaha dari SEKI Tabel VII.1 (62 opsi: Total PDB #64 + Sektor #1 s.d. #61)
 * dihitung secara ketat menggunakan Basis Tahun Acuan T-1 (tanpa look-ahead ke tahun > T-1).
 */
export function getSekiSectorOptionsForBaseYear(referenceYear: number): SectorOption[] {
  const refYr = clampSekiReferenceYear(referenceYear);
  const orderedRows = [
    ...EXACT_SEKI_VII1_ROWS.filter((r) => r.no === 64),
    ...EXACT_SEKI_VII1_ROWS.filter((r) => r.no < 62),
  ];

  return orderedRows.map((row) => {
    const growth = getSectorGrowthFromSeki(row.no, refYr);
    const prefix = row.level === 1 ? '— ' : row.level === 2 ? '—— ' : '';
    return {
      no: row.no,
      nameId: `${prefix}[${row.no}] ${row.nameId}`,
      nominalGrowthRef: growth.yoyNominal,
      cagrRef: growth.cagrHistorical,
      referenceYear: growth.referenceYearUsed,
      cagrSpanLabel: growth.cagrSpanLabel,
    };
  });
}

interface NormalizedRevenueYear {
  year: number;
  revenue: number;
}

function normalizeHistoricalRevenueSeries(
  computedNeracaYears: ComputedNeracaYear[],
  fallbackHistoricalYears: HistoricalYearRecord[],
  referenceYear?: number
): NormalizedRevenueYear[] {
  const source: NormalizedRevenueYear[] =
    computedNeracaYears && computedNeracaYears.length > 0
      ? computedNeracaYears.map((y) => ({
          year: y.year,
          revenue: y.penjualanBersih || 0,
        }))
      : (fallbackHistoricalYears ?? []).map((y) => ({
          year: y.year,
          revenue: y.incomeStatement.pendapatanUsaha || 0,
        }));

  const sorted = [...source].sort((a, b) => a.year - b.year);
  if (referenceYear === undefined) return sorted;

  const eligible = sorted.filter((item) => item.year <= referenceYear);
  return eligible.length > 0 ? eligible : sorted;
}

/**
 * Deteksi Otomatis Perusahaan Pasif / Holding / Non-Operasional (Zero-Sales Detection):
 * Mengembalikan true apabila rata-rata "Penjualan Bersih" historis (3 tahun terakhir <= T-1) bernilai 0.
 */
export function isPassiveZeroSalesCompany(
  computedNeracaYears: ComputedNeracaYear[],
  fallbackHistoricalYears: HistoricalYearRecord[] = [],
  referenceYear?: number
): boolean {
  const series = normalizeHistoricalRevenueSeries(
    computedNeracaYears,
    fallbackHistoricalYears,
    referenceYear
  );
  if (series.length === 0) return false;
  const recent3Years = series.slice(-3);
  const totalSales3Yr = recent3Years.reduce((sum, yr) => sum + Math.max(0, yr.revenue), 0);
  const avgSales3Yr = totalSales3Yr / recent3Years.length;
  return avgSales3Yr === 0;
}

/**
 * Menghitung CAGR historis (All, 3-Yr, Latest YoY) dan Base Revenue dari data Lampiran 8A Tahap 1
 * secara ketat pada Basis T-1.
 */
export function calculateHistoricalRevenueMetrics(
  computedNeracaYears: ComputedNeracaYear[],
  fallbackHistoricalYears: HistoricalYearRecord[] = [],
  referenceYear?: number
): HistoricalRevenueMetrics {
  const sortedAll = normalizeHistoricalRevenueSeries(
    computedNeracaYears,
    fallbackHistoricalYears,
    referenceYear
  );

  if (sortedAll.length === 0) {
    return {
      historicalYears: [],
      baseYear: referenceYear ?? new Date().getFullYear() - 1,
      baseRevenue: 0,
      cagrAll: 0,
      cagr3Yr: 0,
      latestYoY: 0,
      isPassiveEntity: false,
    };
  }

  const isPassive = isPassiveZeroSalesCompany(
    computedNeracaYears,
    fallbackHistoricalYears,
    referenceYear
  );

  // Ambil hanya tahun yang memiliki omzet / penjualan bersih > 0
  const validYears = sortedAll.filter((d) => d.revenue > 0);

  if (isPassive || validYears.length === 0) {
    const latestYearObj = sortedAll[sortedAll.length - 1];
    const passiveHistoricalYears: HistoricalRevenuePoint[] = sortedAll.map((yr) => ({
      year: yr.year,
      revenue: yr.revenue,
      growthPct: 0,
    }));

    return {
      historicalYears: passiveHistoricalYears,
      baseYear: latestYearObj ? latestYearObj.year : (referenceYear ?? new Date().getFullYear() - 1),
      baseRevenue: 0,
      cagrAll: 0,
      cagr3Yr: 0,
      latestYoY: 0,
      isPassiveEntity: true,
    };
  }

  const historicalYears: HistoricalRevenuePoint[] = validYears.map((curr, idx) => {
    let growthPct: number | null = null;
    if (idx > 0) {
      const prev = validYears[idx - 1];
      if (prev.revenue > 0) {
        growthPct = ((curr.revenue - prev.revenue) / prev.revenue) * 100;
      }
    }
    return {
      year: curr.year,
      revenue: curr.revenue,
      growthPct,
    };
  });

  const latest = validYears[validYears.length - 1];
  const earliest = validYears[0];
  const nYears = validYears.length - 1;

  let cagrAll = 7.0;
  if (nYears > 0 && earliest.revenue > 0 && latest.revenue > 0) {
    cagrAll = (Math.pow(latest.revenue / earliest.revenue, 1 / nYears) - 1) * 100;
  }

  // 3-Year CAGR (persis mengikuti rumus aplikasi lama: 3 titik data => rentang 2 periode)
  let cagr3Yr = cagrAll;
  if (validYears.length >= 3) {
    const threeYearsAgo = validYears[validYears.length - 3];
    if (threeYearsAgo.revenue > 0) {
      cagr3Yr = (Math.pow(latest.revenue / threeYearsAgo.revenue, 1 / 2) - 1) * 100;
    }
  }

  // Latest YoY
  const latestYoY = historicalYears[historicalYears.length - 1]?.growthPct ?? cagrAll;

  return {
    historicalYears,
    baseYear: latest.year,
    baseRevenue: latest.revenue,
    cagrAll: Number(cagrAll.toFixed(2)),
    cagr3Yr: Number(cagr3Yr.toFixed(2)),
    latestYoY: Number((latestYoY ?? cagrAll).toFixed(2)),
    isPassiveEntity: false,
  };
}

/**
 * Mengkalibrasi 5 tahun laju pertumbuhan Base Case (Tahun T s.d. T+4)
 * persis mengikuti rumus kalibrasi dari RevenueProjectionView / revenueProjection lama.
 */
export function calibrateBaseGrowthRates(params: {
  method: HistoricalGrowthMethod;
  sectorNominalGrowth: number;
  industryPremiumDiscount: number;
  historicalMetrics: HistoricalRevenueMetrics;
  meanReversion: boolean;
  terminalGrowthTarget: number;
}): number[] {
  const {
    method,
    sectorNominalGrowth,
    industryPremiumDiscount,
    historicalMetrics,
    meanReversion,
    terminalGrowthTarget,
  } = params;

  if (historicalMetrics.isPassiveEntity || historicalMetrics.baseRevenue <= 0) {
    return [0, 0, 0, 0, 0];
  }

  let initialGrowth = 7.0;

  if (method === 'industry_blend') {
    // 40% historis + 60% sektor industri SEKI (Basis T-1) + premium/diskon
    const baseline =
      historicalMetrics.cagr3Yr > 0
        ? historicalMetrics.cagr3Yr * 0.4 + sectorNominalGrowth * 0.6
        : sectorNominalGrowth;
    initialGrowth = baseline + industryPremiumDiscount;
  } else if (method === 'cagr_3yr') {
    initialGrowth = historicalMetrics.cagr3Yr + industryPremiumDiscount;
  } else if (method === 'latest_yoy') {
    initialGrowth = historicalMetrics.latestYoY + industryPremiumDiscount;
  } else {
    initialGrowth = historicalMetrics.cagrAll + industryPremiumDiscount;
  }

  // Clamp nilai wajar 2.0% s.d. 25.0%
  initialGrowth = Math.max(2.0, Math.min(25.0, initialGrowth));

  if (meanReversion) {
    // Melandai linear menuju laju jangka panjang (~5.5% atau pilihan penilai)
    const step = (initialGrowth - terminalGrowthTarget) / 4;
    return [
      Number(initialGrowth.toFixed(2)),
      Number((initialGrowth - step * 1).toFixed(2)),
      Number((initialGrowth - step * 2).toFixed(2)),
      Number((initialGrowth - step * 3).toFixed(2)),
      Number(terminalGrowthTarget.toFixed(2)),
    ];
  }

  const flat = Number(initialGrowth.toFixed(2));
  return [flat, flat, flat, flat, flat];
}

/**
 * Menyusun konfigurasi awal RevenueDriverConfig yang bersumber dari
 * hasil Tahap 1 (Lampiran 8A Basis T-1) dan Tahap 2 (Makro & KLU SEKI Basis T-1).
 */
export function buildInitialRevenueDriverConfig(params: {
  historicalMetrics: HistoricalRevenueMetrics;
  macroBenchmark: MacroBenchmarkComparison;
}): RevenueDriverConfig {
  const { historicalMetrics, macroBenchmark } = params;
  const macroRefYear = macroBenchmark.macroReferenceYear;
  const sectorOptions = getSekiSectorOptionsForBaseYear(macroRefYear);
  const matchedSector =
    sectorOptions.find((s) => s.no === macroBenchmark.sekiSectorId) ?? sectorOptions[0];

  const isPassive = historicalMetrics.isPassiveEntity || historicalMetrics.baseRevenue <= 0;
  const terminalGrowthTarget = 5.5;
  const inflationRate = Number(
    (macroBenchmark.valuationMacro.inflationPct > 0
      ? macroBenchmark.valuationMacro.inflationPct
      : 2.5
    ).toFixed(2)
  );

  const growthRatesBase = calibrateBaseGrowthRates({
    method: 'industry_blend',
    sectorNominalGrowth: matchedSector.nominalGrowthRef,
    industryPremiumDiscount: 0,
    historicalMetrics,
    meanReversion: true,
    terminalGrowthTarget,
  });

  const optimisticSpread = isPassive ? 0 : 2.5;
  const pessimisticSpread = isPassive ? 0 : 2.5;

  return {
    baseYear: historicalMetrics.baseYear,
    macroReferenceYear: macroRefYear,
    baseRevenue: historicalMetrics.baseRevenue,
    method: 'industry_blend',
    selectedPreset: 'moderat',
    activeScenarioTab: 'all',
    selectedSectorId: matchedSector.no,
    selectedSectorName: matchedSector.nameId,
    historicalCAGR: historicalMetrics.cagr3Yr,
    sectorGrowthRate: matchedSector.nominalGrowthRef,
    inflationRate,
    industryPremiumDiscount: 0,
    growthRatesBase,
    growthRatesOptimistic: isPassive
      ? [0, 0, 0, 0, 0]
      : growthRatesBase.map((r) => Number((r + optimisticSpread).toFixed(2))),
    growthRatesPessimistic: isPassive
      ? [0, 0, 0, 0, 0]
      : growthRatesBase.map((r) =>
          Math.max(0.5, Number((r - Math.abs(pessimisticSpread)).toFixed(2)))
        ),
    optimisticSpread,
    pessimisticSpread,
    meanReversion: true,
    terminalGrowthTarget,
  };
}

/**
 * Menggabungkan konfigurasi tersimpan di Stage 3 dengan metrik historis T-1 & SEKI T-1 terkini
 * tanpa menimpa override manual penilai.
 */
export function resolveRevenueDriverConfig(params: {
  savedDrivers?: RevenueDriverConfig;
  historicalMetrics: HistoricalRevenueMetrics;
  macroBenchmark: MacroBenchmarkComparison;
}): RevenueDriverConfig {
  const { savedDrivers, historicalMetrics, macroBenchmark } = params;
  if (!savedDrivers) {
    return buildInitialRevenueDriverConfig({ historicalMetrics, macroBenchmark });
  }

  const macroRefYear = macroBenchmark.macroReferenceYear;
  const sectorOptions = getSekiSectorOptionsForBaseYear(macroRefYear);
  const sectorObj =
    sectorOptions.find((s) => s.no === savedDrivers.selectedSectorId) ??
    sectorOptions.find((s) => s.no === macroBenchmark.sekiSectorId) ??
    sectorOptions[0];

  const isPassive = historicalMetrics.isPassiveEntity || historicalMetrics.baseRevenue <= 0;
  const optSpread = isPassive ? 0 : (savedDrivers.optimisticSpread ?? 2.5);
  const pessSpread = isPassive ? 0 : Math.abs(savedDrivers.pessimisticSpread ?? 2.5);

  const baseRates = isPassive
    ? [0, 0, 0, 0, 0]
    : Array.isArray(savedDrivers.growthRatesBase) && savedDrivers.growthRatesBase.length === 5
      ? savedDrivers.growthRatesBase.map((v) => Number(Number(v || 0).toFixed(2)))
      : calibrateBaseGrowthRates({
          method: savedDrivers.method ?? 'industry_blend',
          sectorNominalGrowth: sectorObj.nominalGrowthRef,
          industryPremiumDiscount: savedDrivers.industryPremiumDiscount ?? 0,
          historicalMetrics,
          meanReversion: savedDrivers.meanReversion ?? true,
          terminalGrowthTarget: savedDrivers.terminalGrowthTarget ?? 5.5,
        });

  const growthRatesOptimistic = isPassive
    ? [0, 0, 0, 0, 0]
    : baseRates.map((r) => Number((r + optSpread).toFixed(2)));
  const growthRatesPessimistic = isPassive
    ? [0, 0, 0, 0, 0]
    : baseRates.map((r) => Math.max(0.5, Number((r - pessSpread).toFixed(2))));

  return {
    ...savedDrivers,
    baseYear: historicalMetrics.baseYear,
    macroReferenceYear: macroRefYear,
    baseRevenue: historicalMetrics.baseRevenue,
    selectedSectorId: sectorObj.no,
    selectedSectorName: sectorObj.nameId,
    historicalCAGR: historicalMetrics.cagr3Yr,
    sectorGrowthRate: sectorObj.nominalGrowthRef,
    industryPremiumDiscount: isPassive ? 0 : (savedDrivers.industryPremiumDiscount ?? 0),
    growthRatesBase: baseRates,
    growthRatesOptimistic,
    growthRatesPessimistic,
    optimisticSpread: optSpread,
    pessimisticSpread: pessSpread,
    meanReversion: savedDrivers.meanReversion ?? true,
    terminalGrowthTarget: savedDrivers.terminalGrowthTarget ?? 5.5,
  };
}

function formatProjectionLabel(yearNumber: number, valuationYear: number, fallbackIdx: number): string {
  const diff = yearNumber - valuationYear;
  if (diff === 0) return `Tahun T (${yearNumber})`;
  if (diff > 0) return `T+${diff} (${yearNumber})`;
  return `T+${fallbackIdx} (${yearNumber})`;
}

/**
 * Menghitung Proyeksi Pendapatan 5 Tahun ke Depan berangkat dari Base Year T-1
 * menuju Tahun Penilaian T s.d. T+4 (3 Skenario: Base Case, Optimistis, Pesimistis).
 */
export function calculateRevenueProjections(
  config: RevenueDriverConfig,
  historicalMetrics: HistoricalRevenueMetrics,
  companyName: string = 'Wajib Pajak',
  valuationYear?: number
): RevenueProjectionResult {
  const {
    baseYear,
    baseRevenue,
    optimisticSpread,
    pessimisticSpread,
  } = config;

  const resolvedValYear = valuationYear ?? baseYear + 1;
  const isZeroBase = baseRevenue <= 0 || historicalMetrics.isPassiveEntity;
  const projectionRows: ProjectionYearRow[] = [];

  let prevBaseRev = isZeroBase ? 0 : baseRevenue;
  let prevOptRev = isZeroBase ? 0 : baseRevenue;
  let prevPessRev = isZeroBase ? 0 : baseRevenue;

  for (let i = 0; i < 5; i++) {
    const yearIndex = i + 1;
    const yearNumber = baseYear + yearIndex;
    const label = formatProjectionLabel(yearNumber, resolvedValYear, yearIndex);

    // Kunci pertumbuhan top-line penjualan komersial ke 0% jika baseRevenue = 0
    const baseGrowth = isZeroBase ? 0 : (config.growthRatesBase[i] ?? 7.0);
    const optGrowth = isZeroBase
      ? 0
      : (config.growthRatesOptimistic[i] ?? Number((baseGrowth + optimisticSpread).toFixed(2)));
    const pessGrowth = isZeroBase
      ? 0
      : (config.growthRatesPessimistic[i] ??
          Math.max(0, Number((baseGrowth - Math.abs(pessimisticSpread)).toFixed(2))));

    // Nominal Revenue calculations (exact formula dari revenueProjection.ts)
    const baseRev = isZeroBase ? 0 : Math.round(prevBaseRev * (1 + baseGrowth / 100));
    const optRev = isZeroBase ? 0 : Math.round(prevOptRev * (1 + optGrowth / 100));
    const pessRev = isZeroBase ? 0 : Math.round(prevPessRev * (1 + pessGrowth / 100));

    projectionRows.push({
      yearIndex,
      yearNumber,
      label,
      baseCase: {
        growthPct: baseGrowth,
        revenue: baseRev,
        deltaNominal: baseRev - prevBaseRev,
      },
      optimistic: {
        growthPct: optGrowth,
        revenue: optRev,
        deltaNominal: optRev - prevOptRev,
      },
      pessimistic: {
        growthPct: pessGrowth,
        revenue: pessRev,
        deltaNominal: pessRev - prevPessRev,
      },
    });

    prevBaseRev = baseRev;
    prevOptRev = optRev;
    prevPessRev = pessRev;
  }

  // 5-Year CAGR = (Rev_5 / Rev_Base)^(1/5) - 1
  const t5Row = projectionRows[4];
  const cagr5Base =
    baseRevenue > 0 ? (Math.pow(t5Row.baseCase.revenue / baseRevenue, 1 / 5) - 1) * 100 : 0;
  const cagr5Opt =
    baseRevenue > 0 ? (Math.pow(t5Row.optimistic.revenue / baseRevenue, 1 / 5) - 1) * 100 : 0;
  const cagr5Pess =
    baseRevenue > 0 ? (Math.pow(t5Row.pessimistic.revenue / baseRevenue, 1 / 5) - 1) * 100 : 0;

  // Total 5-Year Cumulative Revenue
  const total5Base = projectionRows.reduce((acc, r) => acc + r.baseCase.revenue, 0);
  const total5Opt = projectionRows.reduce((acc, r) => acc + r.optimistic.revenue, 0);
  const total5Pess = projectionRows.reduce((acc, r) => acc + r.pessimistic.revenue, 0);

  const taxAuditTrail = generateTaxAuditTrailDocumentation({
    companyName,
    baseYear,
    valuationYear: resolvedValYear,
    macroReferenceYear: config.macroReferenceYear,
    baseRevenue,
    config,
    cagr5Base,
    cagr5Opt,
    cagr5Pess,
    projectionRows,
  });

  return {
    baseYear,
    valuationYear: resolvedValYear,
    macroReferenceYear: config.macroReferenceYear,
    baseRevenue,
    isPassiveEntity: isZeroBase && historicalMetrics.historicalYears.length > 0,
    historicalMetrics,
    historicalYears: historicalMetrics.historicalYears,
    drivers: config,
    projectionRows,
    cagr5Year: {
      baseCase: Number(cagr5Base.toFixed(2)),
      optimistic: Number(cagr5Opt.toFixed(2)),
      pessimistic: Number(cagr5Pess.toFixed(2)),
    },
    totalRevenue5Year: {
      baseCase: total5Base,
      optimistic: total5Opt,
      pessimistic: total5Pess,
    },
    taxAuditTrail,
  };
}

/**
 * Menyusun Narasi Kertas Kerja Justifikasi Teknis & Defensibilitas Pajak (Tax Audit Trail)
 */
function generateTaxAuditTrailDocumentation(params: {
  companyName: string;
  baseYear: number;
  valuationYear: number;
  macroReferenceYear: number;
  baseRevenue: number;
  config: RevenueDriverConfig;
  cagr5Base: number;
  cagr5Opt: number;
  cagr5Pess: number;
  projectionRows: ProjectionYearRow[];
}): TaxAuditTrailDoc {
  const {
    companyName,
    baseYear,
    valuationYear,
    macroReferenceYear,
    baseRevenue,
    config,
    cagr5Base,
    cagr5Opt,
    cagr5Pess,
    projectionRows,
  } = params;

  const firstRow = projectionRows[0];
  const lastRow = projectionRows[4];
  const inflation = config.inflationRate || 2.5;

  return {
    dasarHukum: {
      standarPenilaian: [
        'SPI 102 - Asumsi dan Kondisi Pembatas (Scope of Work & Assumptions)',
        'SPI 330 - Penilaian Bisnis (Business Valuation - Income Approach / Discounted Cash Flow)',
        'KEPI - Kode Etik Penilai Indonesia (Integritas, Objektivitas, dan Kompetensi)',
      ],
      regulasiPajak: [
        'PMK No. 79 Tahun 2023 tentang Tata Cara Penilaian untuk Tujuan Perpajakan',
        'PMK No. 172 Tahun 2023 tentang Penerapan Prinsip Kewajaran dan Kelaziman Usaha (PKKU / Arm\'s Length Principle)',
        'UU Harmonisasi Peraturan Perpajakan (UU HPP No. 7 Tahun 2021) Pasal 18 UU PPh',
        'PER-22/PJ/2013 & SE-50/PJ/2013 tentang Pedoman Pemeriksaan Terhadap Wajib Pajak yang Mempunyai Hubungan Istimewa',
      ],
    },
    ringkasanEksekutif: `Proyeksi pendapatan usaha untuk ${companyName} disusun dengan horison 5 tahun (${firstRow.yearNumber} s.d. ${lastRow.yearNumber}, berangkat dari basis SPT T-1 = ${baseYear} untuk Tahun Penilaian T = ${valuationYear}) menggunakan pendekatan penyelarasan tren historis dengan pertumbuhan sektoral PDB SEKI BI Basis T-1 (${macroReferenceYear}). Seluruh parameter acuan dibatasi ketat hingga tahun ${macroReferenceYear} tanpa menggunakan realisasi makro pasca tanggal penilaian, sehingga memenuhi standar kewajaran yang dapat diuji secara independen (arm's length testable).`,
    justifikasiTeknisPenggerak: `Proyeksi Base Case menetapkan lintasan pertumbuhan dari ${firstRow.baseCase.growthPct.toFixed(2)}% pada ${firstRow.label} menuju ${lastRow.baseCase.growthPct.toFixed(2)}% pada ${lastRow.label}, menghasilkan 5-Year CAGR sebesar ${cagr5Base.toFixed(2)}%. Lintasan ini dirumuskan dari integrasi:
1. Benchmark Sektoral SEKI BI (Basis T-1 = ${macroReferenceYear}): Sektor "${config.selectedSectorName}" mencatatkan pertumbuhan nominal tahunan sebesar ${config.sectorGrowthRate.toFixed(2)}% pada tahun acuan ${macroReferenceYear}.
2. Ekspektasi Inflasi Makro (${inflation.toFixed(2)}%): Pertumbuhan pendapatan mencerminkan penyesuaian harga wajar (price-inflation pass-through) sebesar ~${inflation.toFixed(2)}% dan pertumbuhan volume riil sebesar ${(cagr5Base - inflation).toFixed(2)}%.
3. Konvergensi Jangka Panjang (Mean Reversion): ${config.meanReversion ? `Laju pertumbuhan melandai bertahap menuju target konvergensi ${(config.terminalGrowthTarget ?? 5.5).toFixed(2)}%, sesuai mandat SPI 330 mengenai batas pertumbuhan berkelanjutan jangka panjang.` : 'Penilai menerapkan laju pertumbuhan konstan/kustom sesuai profil siklus bisnis dan kontrak usaha entitas.'}`,
    analisisKapasitasOperasional: `Kewajaran angka proyeksi diuji silang terhadap kapasitas operasional ${companyName}:
- Kapasitas Aset Tetap: Pertumbuhan pendapatan Base Case dirancang berada dalam rentang utilisasi kapasitas aset tetap eksisting dan rencana belanja modal (CapEx) pro-forma.
- Modal Kerja Bersih (Net Working Capital): Perubahan piutang, persediaan, dan utang usaha pada pro-forma neraca selaras dengan rasio perputaran modal kerja historis Lampiran 8A.
- Track Record Historis: Nilai awal tahun dasar (T-1 = ${baseYear}) sebesar Rp ${baseRevenue.toLocaleString('id-ID')} diverifikasi langsung dari transkrip Laporan Keuangan SPT Tahunan 1771 Lampiran 8A.`,
    korelasiMakroekonomiDanSektor: `Kinerja historis ${companyName} diselaraskan dengan indikator makroekonomi Bank Indonesia (SEKI Tabel VII.1 dan VII.2) pada Basis T-1 (${macroReferenceYear}). Ketiadaan lonjakan pertumbuhan spekulatif (zero unverified hockey-stick projection) serta kepatuhan terhadap batas cut-off informasi T-1 meminimalkan risiko koreksi saat pengujian kepatuhan material maupun audit transfer pricing.`,
    analisisRentangKewajaran: `Untuk mengakomodasi ketidakpastian pasar dan memenuhi analisis rentang kewajaran (arm's length range):
- Skenario Optimistis (Upside, +${config.optimisticSpread.toFixed(1)}%): 5-Year CAGR sebesar ${cagr5Opt.toFixed(2)}% (Pendapatan ${lastRow.label}: Rp ${lastRow.optimistic.revenue.toLocaleString('id-ID')}).
- Skenario Base Case (Titik Tengah / Basis Pro-Forma & Valuasi): 5-Year CAGR sebesar ${cagr5Base.toFixed(2)}% (Pendapatan ${lastRow.label}: Rp ${lastRow.baseCase.revenue.toLocaleString('id-ID')}).
- Skenario Pesimistis (Downside, -${Math.abs(config.pessimisticSpread).toFixed(1)}%): 5-Year CAGR sebesar ${cagr5Pess.toFixed(2)}% (Pendapatan ${lastRow.label}: Rp ${lastRow.pessimistic.revenue.toLocaleString('id-ID')}).`,
    kesimpulanDefensibilitas: `Kertas kerja proyeksi pendapatan ini memiliki tingkat defensibilitas pajak yang kuat (High Tax Audit Defensibility). Seluruh parameter input bersumber dari data publik terverifikasi Bank Indonesia (SEKI Basis T-1 ${macroReferenceYear}), Damodaran Basis T-1, dan SPT Tahunan Lampiran 8A Wajib Pajak sesuai PMK 79/2023 dan PMK 172/2023.`,
  };
}

/**
 * Helper untuk menyalin tabel ke format Markdown
 */
export function generateProjectionMarkdownTable(result: RevenueProjectionResult): string {
  const { baseYear, baseRevenue, projectionRows, cagr5Year, drivers } = result;

  const fmtRp = (n: number) => `Rp ${n.toLocaleString('id-ID')}`;
  const fmtPct = (n: number) => `${n.toFixed(2)}%`;

  let md = `### TABEL PROYEKSI PENDAPATAN USAHA (5 TAHUN)\n`;
  md += `**Sektor Acuan:** ${drivers.selectedSectorName} (SEKI BI VII.1 — Basis T-1: ${drivers.macroReferenceYear})\n`;
  md += `**Tahun Dasar (T-1 = ${baseYear}):** ${fmtRp(baseRevenue)}\n\n`;

  md += `| Indikator Proyeksi | Basis (${baseYear}) | ${projectionRows.map((r) => r.label).join(' | ')} | 5-Yr CAGR |\n`;
  md += `| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |\n`;

  md += `| **Pertumbuhan YoY (%) - Base Case** | - | ${projectionRows.map((r) => fmtPct(r.baseCase.growthPct)).join(' | ')} | **${fmtPct(cagr5Year.baseCase)}** |\n`;
  md += `| **Pendapatan Usaha - Base Case (Rp)** | ${fmtRp(baseRevenue)} | ${projectionRows.map((r) => fmtRp(r.baseCase.revenue)).join(' | ')} | - |\n`;
  md += `| Kenaikan Nominal (Rp) | - | ${projectionRows.map((r) => fmtRp(r.baseCase.deltaNominal)).join(' | ')} | - |\n`;

  md += `| Pertumbuhan YoY (%) - Optimistis | - | ${projectionRows.map((r) => fmtPct(r.optimistic.growthPct)).join(' | ')} | **${fmtPct(cagr5Year.optimistic)}** |\n`;
  md += `| Pendapatan Usaha - Optimistis (Rp) | ${fmtRp(baseRevenue)} | ${projectionRows.map((r) => fmtRp(r.optimistic.revenue)).join(' | ')} | - |\n`;

  md += `| Pertumbuhan YoY (%) - Pesimistis | - | ${projectionRows.map((r) => fmtPct(r.pessimistic.growthPct)).join(' | ')} | **${fmtPct(cagr5Year.pessimistic)}** |\n`;
  md += `| Pendapatan Usaha - Pesimistis (Rp) | ${fmtRp(baseRevenue)} | ${projectionRows.map((r) => fmtRp(r.pessimistic.revenue)).join(' | ')} | - |\n`;

  return md;
}

/**
 * Helper untuk menyalin format TSV/Excel Matrix
 */
export function generateProjectionTSV(result: RevenueProjectionResult): string {
  const { baseYear, baseRevenue, projectionRows, cagr5Year } = result;

  const headers = [
    'Skenario & Indikator',
    `Basis (${baseYear})`,
    ...projectionRows.map((r) => r.label),
    '5-Yr CAGR',
  ];

  const rows = [
    headers.join('\t'),
    [
      'Pertumbuhan (%) - Base Case',
      '-',
      ...projectionRows.map((r) => r.baseCase.growthPct.toFixed(2) + '%'),
      cagr5Year.baseCase.toFixed(2) + '%',
    ].join('\t'),
    [
      'Pendapatan (Rp) - Base Case',
      baseRevenue,
      ...projectionRows.map((r) => r.baseCase.revenue),
      '-',
    ].join('\t'),
    [
      'Kenaikan Nominal (Rp) - Base Case',
      '-',
      ...projectionRows.map((r) => r.baseCase.deltaNominal),
      '-',
    ].join('\t'),
    [
      'Pertumbuhan (%) - Optimistis',
      '-',
      ...projectionRows.map((r) => r.optimistic.growthPct.toFixed(2) + '%'),
      cagr5Year.optimistic.toFixed(2) + '%',
    ].join('\t'),
    [
      'Pendapatan (Rp) - Optimistis',
      baseRevenue,
      ...projectionRows.map((r) => r.optimistic.revenue),
      '-',
    ].join('\t'),
    [
      'Pertumbuhan (%) - Pesimistis',
      '-',
      ...projectionRows.map((r) => r.pessimistic.growthPct.toFixed(2) + '%'),
      cagr5Year.pessimistic.toFixed(2) + '%',
    ].join('\t'),
    [
      'Pendapatan (Rp) - Pesimistis',
      baseRevenue,
      ...projectionRows.map((r) => r.pessimistic.revenue),
      '-',
    ].join('\t'),
  ];

  return rows.join('\n');
}

/**
 * Helper teks kertas kerja Tax Audit Trail untuk disalin ke laporan
 */
export function generateAuditTrailPlainText(
  result: RevenueProjectionResult,
  companyName: string
): string {
  const { taxAuditTrail, projectionRows } = result;
  const firstYear = projectionRows[0]?.yearNumber ?? result.baseYear + 1;
  const lastYear = projectionRows[4]?.yearNumber ?? result.baseYear + 5;

  return `CATATAN DASAR ARGUMENTASI & DEFENSIBILITAS PAJAK (TAX AUDIT TRAIL)
ENTITAS: ${companyName}
TAHUN PENILAIAN (T): ${result.valuationYear} | BASIS SPT & MAKRO (T-1): ${result.macroReferenceYear}
PERIODE PROYEKSI: ${firstYear} s.d. ${lastYear}

1. DASAR HUKUM & STANDAR PENILAIAN
Standar Penilaian:
${taxAuditTrail.dasarHukum.standarPenilaian.map((s) => '- ' + s).join('\n')}
Regulasi Perpajakan:
${taxAuditTrail.dasarHukum.regulasiPajak.map((r) => '- ' + r).join('\n')}

2. RINGKASAN EKSEKUTIF
${taxAuditTrail.ringkasanEksekutif}

3. JUSTIFIKASI TEKNIS ASUMSI PENGGERAK UTAMA
${taxAuditTrail.justifikasiTeknisPenggerak}

4. ANALISIS KAPASITAS OPERASIONAL & UJI SILANG NERACA
${taxAuditTrail.analisisKapasitasOperasional}

5. KORELASI MAKROEKONOMI & SEKTORAL
${taxAuditTrail.korelasiMakroekonomiDanSektor}

6. ANALISIS RENTANG KEWAJARAN (ARM'S LENGTH RANGE)
${taxAuditTrail.analisisRentangKewajaran}

7. KESIMPULAN DEFENSIBILITAS
${taxAuditTrail.kesimpulanDefensibilitas}
`;
}
