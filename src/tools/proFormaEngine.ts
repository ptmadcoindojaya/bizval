import {
  AnomalyCheckItem,
  ComputedYearMetrics,
  HistoricalYearRecord,
  ProFormaYearRow,
  ProjectionAssumptions,
} from '../types/valuation';
import { ProformaYearMetrics } from '../types/proformaIncome';
import { ProformaBalanceSheetYear } from '../types/proformaBalanceSheet';

export interface ProFormaOutput {
  baseYear: number;
  rows: ProFormaYearRow[];
  validationChecks: AnomalyCheckItem[];
  projectedRevenueCagrPct: number;
  avgProjectedEbitdaMarginPct: number;
  allBalanceSheetsBalanced: boolean;
}

export function deriveAssumptionsFromHistory(
  historicalYears: HistoricalYearRecord[],
  metrics: ComputedYearMetrics[],
  sectorGrowthPct: number
): ProjectionAssumptions {
  if (historicalYears.length === 0 || metrics.length === 0) {
    return {
      projectionHorizonYears: 5,
      revenueGrowthRates: [8.0, 7.5, 7.0, 6.0, 5.0],
      cogsPctOfRevenue: 64.0,
      opexPctOfRevenue: 16.5,
      depreciationPctOfFixedAssets: 8.5,
      capexPctOfRevenue: 4.5,
      effectiveTaxRatePct: 22.0,
      arDays: 45,
      inventoryDays: 55,
      apDays: 40,
      dividendPayoutRatioPct: 25.0,
      interestRateOnDebtPct: 9.25,
      terminalGrowthRatePct: 4.5,
    };
  }

  const latest = historicalYears[historicalYears.length - 1];
  const latestMetric = metrics[metrics.length - 1];
  const rev = Math.max(1, latest.incomeStatement.pendapatanUsaha);
  const cogs = Math.max(1, latest.incomeStatement.bebanPokokPenjualan);

  const avgGrossMargin =
    metrics.reduce((s, m) => s + m.grossMarginPct, 0) / metrics.length;
  const cogsPct = Number(Math.max(10, Math.min(92, 100 - avgGrossMargin)).toFixed(1));

  const latestOpexPct = Number(
    Math.max(3, Math.min(55, (latest.incomeStatement.bebanUsaha / rev) * 100)).toFixed(1)
  );
  const deprPct =
    latest.balanceSheet.asetTetapNeto > 0
      ? Number(
          Math.max(
            2,
            Math.min(25, (latest.incomeStatement.penyusutanDanAmortisasi / latest.balanceSheet.asetTetapNeto) * 100)
          ).toFixed(1)
        )
      : 8.5;

  const arDays = Math.round(Math.max(5, Math.min(180, (latest.balanceSheet.piutangUsaha / rev) * 365)));
  const invDays = Math.round(Math.max(0, Math.min(180, (latest.balanceSheet.persediaan / cogs) * 365)));
  const apDays = Math.round(Math.max(5, Math.min(150, (latest.balanceSheet.utangUsaha / cogs) * 365)));

  const histGrowths = metrics
    .map((m) => m.revenueGrowthPct)
    .filter((v): v is number => v !== null);
  const avgHistGrowth =
    histGrowths.length > 0
      ? histGrowths.reduce((a, b) => a + b, 0) / histGrowths.length
      : sectorGrowthPct + 2;

  const startGrowth = Math.max(2, Math.min(20, (avgHistGrowth * 0.6 + sectorGrowthPct * 0.4)));
  const terminal = Number(Math.max(2.5, Math.min(5.0, sectorGrowthPct * 0.9)).toFixed(1));

  const rates = [0, 1, 2, 3, 4].map((step) => {
    const t = step / 4;
    return Number((startGrowth * (1 - t) + (terminal + 0.5) * t).toFixed(1));
  });

  const interestRate =
    latestMetric.totalUtangBerbunga > 0
      ? Number(
          Math.max(
            4,
            Math.min(16, (latest.incomeStatement.bebanBunga / latestMetric.totalUtangBerbunga) * 100)
          ).toFixed(2)
        )
      : 9.25;

  return {
    projectionHorizonYears: 5,
    revenueGrowthRates: rates,
    cogsPctOfRevenue: cogsPct,
    opexPctOfRevenue: latestOpexPct,
    depreciationPctOfFixedAssets: deprPct,
    capexPctOfRevenue: Number(Math.max(2, Math.min(12, (latest.incomeStatement.penyusutanDanAmortisasi / rev) * 100 * 1.2)).toFixed(1)),
    effectiveTaxRatePct: 22.0,
    arDays,
    inventoryDays: invDays,
    apDays,
    dividendPayoutRatioPct: 25.0,
    interestRateOnDebtPct: interestRate,
    terminalGrowthRatePct: terminal,
  };
}

/**
 * Deterministic 5-year Pro-Forma Income Statement, Balance Sheet (balanced via Cash Flow), and FCFF.
 */
export function buildProFormaModel(
  historicalYears: HistoricalYearRecord[],
  historicalMetrics: ComputedYearMetrics[],
  assumptions: ProjectionAssumptions,
  sectorGrowthPct: number,
  expectedBaseYear?: number,
  baseCaseIncomeRows?: ProformaYearMetrics[],
  baseCaseBalanceSheetYears?: ProformaBalanceSheetYear[]
): ProFormaOutput {
  if (historicalYears.length === 0 || historicalMetrics.length === 0) {
    return {
      baseYear: expectedBaseYear ?? new Date().getFullYear() - 1,
      rows: [],
      validationChecks: [
        {
          id: 'pf-no-hist',
          severity: 'critical',
          code: 'NO_HISTORICAL_BASE',
          title: 'Data Dasar Historis Belum Tersedia',
          message: 'Lengkapi Tahap 1 terlebih dahulu agar model proyeksi pro-forma dapat dibangun.',
        },
      ],
      projectedRevenueCagrPct: 0,
      avgProjectedEbitdaMarginPct: 0,
      allBalanceSheetsBalanced: false,
    };
  }

  // Filter records strictly <= expectedBaseYear if provided, falling back to full list
  const eligibleYears =
    expectedBaseYear !== undefined
      ? historicalYears.filter((y) => y.year <= expectedBaseYear)
      : historicalYears;
  const activePool = eligibleYears.length > 0 ? eligibleYears : historicalYears;
  const base = activePool[activePool.length - 1];
  const baseMetric =
    historicalMetrics.find((m) => m.year === base.year) ??
    historicalMetrics[historicalMetrics.length - 1];
  const baseYear = base.year;

  let prevRev = base.incomeStatement.pendapatanUsaha;
  let prevKas = base.balanceSheet.kasDanSetaraKas;
  let prevFixedAssets = base.balanceSheet.asetTetapNeto;
  let prevEquity = baseMetric.totalEkuitas;
  const fixedOtherCurrentAssets = base.balanceSheet.asetLancarLainnya;
  const fixedOtherNonCurrentAssets = base.balanceSheet.asetTidakLancarLainnya;
  const fixedOtherCurrentLiab = base.balanceSheet.liabilitasJangkaPendekLainnya;
  const fixedOtherNonCurrentLiab = base.balanceSheet.liabilitasJangkaPanjangLainnya;
  const debtConstant = baseMetric.totalUtangBerbunga;

  let prevNwc =
    base.balanceSheet.piutangUsaha + base.balanceSheet.persediaan - base.balanceSheet.utangUsaha;

  const horizon = Math.max(3, Math.min(5, assumptions.projectionHorizonYears || 5));
  const rows: ProFormaYearRow[] = [];

  for (let i = 0; i < horizon; i++) {
    const year = baseYear + i + 1;
    const growthPct =
      assumptions.revenueGrowthRates[i] ??
      assumptions.revenueGrowthRates[assumptions.revenueGrowthRates.length - 1] ??
      5;
    const incRow = baseCaseIncomeRows?.[i];
    const bsRow = baseCaseBalanceSheetYears?.[i];

    const pendapatan = incRow ? incRow.revenue : prevRev * (1 + growthPct / 100);
    const hpp = incRow ? incRow.cogs : pendapatan * (assumptions.cogsPctOfRevenue / 100);
    const labaKotor = incRow ? incRow.grossProfit : pendapatan - hpp;
    const bebanUsaha = incRow
      ? incRow.sellingExpense + incRow.adminExpense
      : pendapatan * (assumptions.opexPctOfRevenue / 100);
    const capex = bsRow ? bsRow.capex : pendapatan * (assumptions.capexPctOfRevenue / 100);
    const penyusutan = incRow
      ? incRow.depreciationExpense
      : bsRow
        ? bsRow.depreciation
        : prevFixedAssets * (assumptions.depreciationPctOfFixedAssets / 100);
    const ebit = incRow ? incRow.operatingIncomeEBIT : labaKotor - bebanUsaha - penyusutan;
    const ebitda = incRow ? incRow.ebitda : ebit + penyusutan;
    const bebanBunga = incRow
      ? incRow.interestExpense
      : debtConstant * (assumptions.interestRateOnDebtPct / 100);
    const ebt = incRow ? incRow.earningsBeforeTaxEBT : ebit - bebanBunga;
    const pajak = incRow
      ? incRow.corporateTaxExpense
      : ebt > 0
        ? ebt * (assumptions.effectiveTaxRatePct / 100)
        : 0;
    const labaBersih = incRow ? incRow.netIncome : ebt - pajak;

    const piutangAkhir = bsRow ? bsRow.piutangUsaha : (pendapatan * assumptions.arDays) / 365;
    const persediaanAkhir = bsRow ? bsRow.persediaan : (hpp * assumptions.inventoryDays) / 365;
    const utangUsahaAkhir = bsRow ? bsRow.hutangUsaha : (hpp * assumptions.apDays) / 365;
    const nwc = bsRow ? bsRow.nwcOperational : piutangAkhir + persediaanAkhir - utangUsahaAkhir;
    const deltaNwc = bsRow ? bsRow.deltaNWC : nwc - prevNwc;

    const nopat = ebit * (1 - assumptions.effectiveTaxRatePct / 100);
    const fcff = nopat + penyusutan - capex - deltaNwc;

    const dividends =
      bsRow !== undefined
        ? bsRow.dividenTahunIni
        : labaBersih > 0
          ? labaBersih * (assumptions.dividendPayoutRatioPct / 100)
          : 0;
    const asetTetapAkhir = bsRow
      ? bsRow.asetTetapBersih
      : Math.max(0, prevFixedAssets + capex - penyusutan);
    const actualAssetDepr = prevFixedAssets + capex - asetTetapAkhir;
    const totalEkuitas = bsRow ? bsRow.totalEkuitas : prevEquity + labaBersih - dividends;

    // Cash Flow Statement integration ensures exact Balance Sheet equilibrium (A = L + E)
    const operatingCashFlow = labaBersih + actualAssetDepr - deltaNwc;
    const kasAkhir = bsRow
      ? bsRow.kasDanSetaraKas
      : prevKas + operatingCashFlow - capex - dividends;

    const totalAset = bsRow
      ? bsRow.totalAktiva
      : kasAkhir +
        piutangAkhir +
        persediaanAkhir +
        fixedOtherCurrentAssets +
        asetTetapAkhir +
        fixedOtherNonCurrentAssets;

    const utangBerbungaAkhir = bsRow
      ? bsRow.hutangBankJangkaPendek + bsRow.hutangBankJangkaPanjang
      : debtConstant;

    const totalLiabilitas = bsRow
      ? bsRow.totalKewajiban
      : utangUsahaAkhir +
        debtConstant +
        fixedOtherCurrentLiab +
        fixedOtherNonCurrentLiab;

    const balanceDiff = bsRow
      ? bsRow.totalAktiva - bsRow.totalKewajibanDanEkuitas
      : totalAset - (totalLiabilitas + totalEkuitas);

    rows.push({
      year,
      pendapatan,
      hpp,
      labaKotor,
      bebanUsaha,
      penyusutan,
      ebitda,
      ebit,
      bebanBunga,
      ebt,
      pajak,
      labaBersih,
      capex,
      nwc,
      deltaNwc,
      fcff,
      kasAkhir,
      piutangAkhir,
      persediaanAkhir,
      asetTetapAkhir,
      totalAset,
      utangUsahaAkhir,
      utangBerbungaAkhir,
      totalLiabilitas,
      totalEkuitas,
      balanceDiff,
    });

    prevRev = pendapatan;
    prevKas = kasAkhir;
    prevFixedAssets = asetTetapAkhir;
    prevEquity = totalEkuitas;
    prevNwc = nwc;
  }

  const firstRev = base.incomeStatement.pendapatanUsaha;
  const lastRev = rows[rows.length - 1]?.pendapatan ?? firstRev;
  const projectedRevenueCagrPct =
    firstRev > 0 && rows.length > 0
      ? (Math.pow(lastRev / firstRev, 1 / rows.length) - 1) * 100
      : 0;

  const avgProjectedEbitdaMarginPct =
    rows.length > 0
      ? rows.reduce((s, r) => s + (r.pendapatan > 0 ? (r.ebitda / r.pendapatan) * 100 : 0), 0) / rows.length
      : 0;

  const allBalanceSheetsBalanced = rows.every((r) => Math.abs(r.balanceDiff) < 1000);

  // Deterministic Assumption Consistency Checks
  const validationChecks: AnomalyCheckItem[] = [];
  if (expectedBaseYear !== undefined && baseYear !== expectedBaseYear) {
    validationChecks.push({
      id: 'pf-base-mismatch',
      severity: 'warning',
      code: 'BASE_YEAR_MISMATCH',
      title: `Tahun Dasar Lampiran 8A (${baseYear}) Berbeda dari SPT Terakhir T-1 (${expectedBaseYear})`,
      message: `Proyeksi saat ini dimulai dari tahun buku ${baseYear} menuju ${baseYear + 1}. Lengkapi data Lampiran 8A tahun ${expectedBaseYear} di Tahap 1 agar proyeksi dimulai tepat pada Tahun Penilaian (${expectedBaseYear + 1}).`,
    });
  }
  if (!allBalanceSheetsBalanced) {
    validationChecks.push({
      id: 'pf-unbal',
      severity: 'critical',
      code: 'PROFORMA_IMBALANCE',
      title: 'Neraca Pro-Forma Tidak Seimbang',
      message: 'Terdapat selisih keseimbangan neraca proyeksi. Periksa apakah neraca tahun dasar (Tahap 1) sudah seimbang.',
    });
  }

  if (assumptions.terminalGrowthRatePct > 5.5) {
    validationChecks.push({
      id: 'pf-high-g',
      severity: 'warning',
      code: 'HIGH_TERMINAL_G',
      title: 'Pertumbuhan Terminal Melebihi Pertumbuhan PDB Jangka Panjang',
      message: `Asumsi terminal growth ${assumptions.terminalGrowthRatePct.toFixed(1)}% melampaui batas wajar makro jangka panjang Indonesia (3,5%–5,0%).`,
    });
  }

  if (projectedRevenueCagrPct > sectorGrowthPct + 7) {
    validationChecks.push({
      id: 'pf-aggr-growth',
      severity: 'warning',
      code: 'AGGRESSIVE_GROWTH',
      title: 'Proyeksi Pertumbuhan Jauh di Atas Sektor KLU',
      message: `CAGR proyeksi (${projectedRevenueCagrPct.toFixed(1)}%) jauh melampaui pertumbuhan sektor KLU (${sectorGrowthPct.toFixed(1)}%). Diperlukan justifikasi kontrak/kapasitas baru.`,
    });
  }

  const avgHistEbitdaMargin =
    historicalMetrics.reduce((s, m) => s + m.ebitdaMarginPct, 0) / historicalMetrics.length;
  if (Math.abs(avgProjectedEbitdaMarginPct - avgHistEbitdaMargin) > 5.0) {
    validationChecks.push({
      id: 'pf-margin-shift',
      severity: 'warning',
      code: 'MARGIN_SHIFT',
      title: 'Pergeseran Margin EBITDA Signifikan (> 500 bps)',
      message: `Rata-rata margin EBITDA proyeksi (${avgProjectedEbitdaMarginPct.toFixed(1)}%) berbeda > 5% dari historis (${avgHistEbitdaMargin.toFixed(1)}%).`,
    });
  }

  const lastRow = rows[rows.length - 1];
  if (lastRow && lastRow.capex < lastRow.penyusutan * 0.75) {
    validationChecks.push({
      id: 'pf-capex-low',
      severity: 'warning',
      code: 'CAPEX_BELOW_DEPR',
      title: 'CapEx Terminal Lebih Rendah dari Penyusutan',
      message: 'Pada tahun terminal, belanja modal jauh lebih kecil dari penyusutan sehingga basis aset produktif menyusut.',
    });
  }

  if (rows.some((r) => r.kasAkhir < 0)) {
    validationChecks.push({
      id: 'pf-neg-cash',
      severity: 'critical',
      code: 'NEGATIVE_CASH',
      title: 'Kas Proyeksi Menjadi Negatif',
      message: 'Asumsi modal kerja, CapEx, atau dividen menghasilkan saldo kas negatif; perlu penyesuaian asumsi atau pembiayaan utang.',
    });
  }

  const maxBsDer =
    baseCaseBalanceSheetYears && baseCaseBalanceSheetYears.length > 0
      ? Math.max(...baseCaseBalanceSheetYears.map((y) => y.debtToEquityRatio))
      : 0;
  if (maxBsDer > 4.0) {
    validationChecks.push({
      id: 'pf-der-pmk169',
      severity: 'warning',
      code: 'DER_EXCEEDS_PMK169',
      title: 'Rasio DER Proyeksi Melampaui Batas 4:1 (PMK 169/2015)',
      message: `Proyeksi DER mencapai ${maxBsDer.toFixed(2)}x (> 4,00x). Beban bunga pinjaman berpotensi terkena koreksi fiskal thin capitalization.`,
    });
  }

  if (validationChecks.length === 0) {
    validationChecks.push({
      id: 'pf-ok',
      severity: 'info',
      code: 'PROFORMA_CONSISTENT',
      title: 'Asumsi Proyeksi & Keseimbangan Neraca Konsisten',
      message: 'Neraca pro-forma 5 tahun seimbang penuh, kas positif, dan seluruh asumsi margin serta terminal growth berada dalam koridor wajar.',
    });
  }

  return {
    baseYear,
    rows,
    validationChecks,
    projectedRevenueCagrPct,
    avgProjectedEbitdaMarginPct,
    allBalanceSheetsBalanced,
  };
}
