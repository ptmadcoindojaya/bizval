import { ComputedNeracaYear } from '../types/financial';
import { HistoricalYearRecord } from '../types/valuation';
import { ProjectionYearRow } from '../types/projection';
import {
  ProformaCostDriversConfig,
  ProformaYearMetrics,
  ProformaScenarioResult,
  ProFormaIncomeStatementResult,
  ProformaTaxAuditTrail,
  ProformaBaseYearActuals,
} from '../types/proformaIncome';

/**
 * Mengonversi fallback HistoricalYearRecord[] (jika neracaYears 8A-6 belum tersedia)
 * ke struktur ComputedNeracaYear minimal untuk kalkulasi baseline laba rugi.
 */
function adaptHistoricalRecordsToNeracaYears(
  records: HistoricalYearRecord[]
): ComputedNeracaYear[] {
  return records.map((rec) => {
    const rev = rec.incomeStatement.pendapatanUsaha || 0;
    const hpp = rec.incomeStatement.bebanPokokPenjualan || 0;
    const grossProfit = rev - hpp;
    const opex = rec.incomeStatement.bebanUsaha || 0;
    const depr = rec.incomeStatement.penyusutanDanAmortisasi || 0;
    const ebit = grossProfit - opex - depr;
    const otherNet =
      (rec.incomeStatement.pendapatanBebanLainNeto || 0) -
      (rec.incomeStatement.bebanBunga || 0);
    const ebt = ebit + otherNet;
    const tax = rec.incomeStatement.bebanPajakPenghasilan || 0;
    const net = ebt - tax;
    const totalAktivaLancar =
      rec.balanceSheet.kasDanSetaraKas +
      rec.balanceSheet.piutangUsaha +
      rec.balanceSheet.persediaan +
      rec.balanceSheet.asetLancarLainnya;
    const totalAktivaTidakLancar =
      rec.balanceSheet.asetTetapNeto + rec.balanceSheet.asetTidakLancarLainnya;
    const totalAktiva = totalAktivaLancar + totalAktivaTidakLancar;
    const totalHutangLancar =
      rec.balanceSheet.utangUsaha +
      rec.balanceSheet.utangBankJangkaPendek +
      rec.balanceSheet.liabilitasJangkaPendekLainnya;
    const totalKewajibanTidakLancar =
      rec.balanceSheet.utangBankJangkaPanjang +
      rec.balanceSheet.liabilitasJangkaPanjangLainnya;
    const totalKewajiban = totalHutangLancar + totalKewajibanTidakLancar;
    const totalEkuitas =
      rec.balanceSheet.modalSaham +
      rec.balanceSheet.saldoLaba +
      rec.balanceSheet.komponenEkuitasLainnya;

    return {
      year: rec.year,
      kasDanSetaraKas: rec.balanceSheet.kasDanSetaraKas,
      investasiSementara: 0,
      piutangUsahaPihakKetiga: rec.balanceSheet.piutangUsaha,
      piutangUsahaPihakIstimewa: 0,
      piutangLainPihakKetiga: 0,
      piutangLainPihakIstimewa: 0,
      penyisihanPiutangRaguRagu: 0,
      persediaan: rec.balanceSheet.persediaan,
      bebanDibayarDiMuka: 0,
      uangMukaPembelian: 0,
      aktivaLancarLainnya: rec.balanceSheet.asetLancarLainnya,
      piutangJangkaPanjang: 0,
      tanahDanBangunan: 0,
      aktivaTetapLainnya: rec.balanceSheet.asetTetapNeto,
      akumulasiPenyusutan: depr > 0 ? Math.round(depr / 0.1) : 0,
      investasiPerusahaanAsosiasi: 0,
      investasiJangkaPanjangLainnya: 0,
      hartaTidakBerwujud: 0,
      aktivaPajakTangguhan: 0,
      aktivaTidakLancarLainnya: rec.balanceSheet.asetTidakLancarLainnya,
      hutangUsahaPihakKetiga: rec.balanceSheet.utangUsaha,
      hutangUsahaPihakIstimewa: 0,
      hutangBunga: 0,
      hutangPajak: 0,
      hutangDeviden: 0,
      biayaYangMasihHarusDibayar: 0,
      hutangBank: rec.balanceSheet.utangBankJangkaPendek,
      bagianHutangJangkaPanjangJatuhTempo: 0,
      uangMukaPelanggan: 0,
      kewajibanLancarLainnya: rec.balanceSheet.liabilitasJangkaPendekLainnya,
      hutangBankJangkaPanjang: rec.balanceSheet.utangBankJangkaPanjang,
      hutangUsahaJangkaPanjangPihakKetiga: 0,
      hutangUsahaJangkaPanjangPihakIstimewa: 0,
      kewajibanPajakTangguhan: 0,
      kewajibanTidakLancarLainnya: rec.balanceSheet.liabilitasJangkaPanjangLainnya,
      modalSaham: rec.balanceSheet.modalSaham,
      agioSaham: 0,
      labaDitahanTahunSebelumnya: rec.balanceSheet.saldoLaba,
      labaDitahanTahunIni: net,
      ekuitasLainLain: rec.balanceSheet.komponenEkuitasLainnya,
      penjualanBersih: rev,
      pembelian: 0,
      persediaanAwal: 0,
      persediaanAkhir: rec.balanceSheet.persediaan,
      hpp,
      labaKotor: grossProfit,
      bebanPenjualan: 0,
      bebanUmumDanAdministrasi: opex + depr,
      labaUsaha: ebit,
      penghasilanBebanLain: otherNet,
      labaSebelumPajak: ebt,
      bebanPajak: tax,
      labaBersih: net,
      totalAktivaLancar,
      totalAktivaTetapBersih: rec.balanceSheet.asetTetapNeto,
      totalAktivaTidakLancar,
      totalAktiva,
      totalHutangLancar,
      totalKewajibanTidakLancar,
      totalKewajiban,
      totalEkuitas,
      totalKewajibanDanEkuitas: totalKewajiban + totalEkuitas,
      selisihNeraca: totalAktiva - (totalKewajiban + totalEkuitas),
      neracaSeimbang: Math.abs(totalAktiva - (totalKewajiban + totalEkuitas)) < 1000,
      modalKerjaBersih: totalAktivaLancar - totalHutangLancar,
      penyusutanDerived: depr,
    };
  });
}

function resolveEligibleNeracaYears(
  computedNeracaYears: ComputedNeracaYear[],
  fallbackHistoricalYears: HistoricalYearRecord[] = [],
  referenceYear?: number
): ComputedNeracaYear[] {
  const source =
    computedNeracaYears && computedNeracaYears.length > 0
      ? computedNeracaYears
      : adaptHistoricalRecordsToNeracaYears(fallbackHistoricalYears);
  const sorted = [...source].sort((a, b) => a.year - b.year);
  if (referenceYear === undefined) return sorted;
  const eligible = sorted.filter((y) => y.year <= referenceYear);
  return eligible.length > 0 ? eligible : sorted;
}

/**
 * Helper untuk mengekstrak Penghasilan / (Beban) Lain-lain historis dari SPT Form 8A (Pos 10).
 * Jika yr.penghasilanBebanLain bernilai 0, diturunkan dari selisih Laba Sebelum Pajak (EBT) - Laba Usaha (EBIT)
 * atau (Laba Bersih + Beban Pajak) - EBIT agar data SPT Form 8A selalu terbaca akurat.
 */
export function extractHistoricalOtherIncome(yr: ComputedNeracaYear): number {
  if (yr.penghasilanBebanLain && yr.penghasilanBebanLain !== 0) {
    return yr.penghasilanBebanLain;
  }
  const sales = yr.penjualanBersih || 0;
  const cogs = yr.hpp || Math.max(0, sales - (yr.labaKotor || 0));
  const grossProfit =
    yr.labaKotor !== undefined && yr.labaKotor !== 0 ? yr.labaKotor : sales - cogs;
  const selling = yr.bebanPenjualan || 0;
  const admin = yr.bebanUmumDanAdministrasi || 0;
  const ebit =
    yr.labaUsaha !== undefined && yr.labaUsaha !== 0
      ? yr.labaUsaha
      : grossProfit - selling - admin;

  if (yr.labaSebelumPajak && yr.labaSebelumPajak !== 0) {
    const diff = yr.labaSebelumPajak - ebit;
    if (diff !== 0) return diff;
  }

  const net = yr.labaBersih || yr.labaDitahanTahunIni || 0;
  const tax = yr.bebanPajak || 0;
  if (net !== 0 || tax !== 0) {
    const impliedEbt = net + tax;
    const diff = impliedEbt - ebit;
    if (diff !== 0) return diff;
  }

  return 0;
}

/**
 * Membangun data realisasi Tahun Dasar (T-1) dari SPT Form 8A untuk kolom Basis pada tabel Proforma Laba Rugi
 */
function buildBaseYearActuals(yr: ComputedNeracaYear): ProformaBaseYearActuals {
  const revenue = yr.penjualanBersih || 0;
  const cogs = yr.hpp || Math.max(0, revenue - (yr.labaKotor || 0));
  const grossProfit =
    yr.labaKotor !== undefined && yr.labaKotor !== 0 ? yr.labaKotor : revenue - cogs;
  const grossMarginPct = revenue > 0 ? Number(((grossProfit / revenue) * 100).toFixed(2)) : 0;

  const sellingExpense = yr.bebanPenjualan || 0;
  const rawAdmin = yr.bebanUmumDanAdministrasi || 0;
  const depreciationExpense =
    (yr.akumulasiPenyusutan || 0) > 0 && (yr.totalAktivaTetapBersih || 0) > 0
      ? Math.min(rawAdmin, Math.round((yr.akumulasiPenyusutan || 0) * 0.1))
      : 0;
  const adminExpense = Math.max(0, rawAdmin - depreciationExpense);
  const totalOpex = sellingExpense + adminExpense + depreciationExpense;

  const operatingIncomeEBIT =
    yr.labaUsaha !== undefined && yr.labaUsaha !== 0
      ? yr.labaUsaha
      : grossProfit - totalOpex;
  const ebitMarginPct =
    revenue > 0 ? Number(((operatingIncomeEBIT / revenue) * 100).toFixed(2)) : 0;
  const ebitda = operatingIncomeEBIT + depreciationExpense;
  const ebitdaMarginPct = revenue > 0 ? Number(((ebitda / revenue) * 100).toFixed(2)) : 0;

  const otherIncome = extractHistoricalOtherIncome(yr);
  const interestExpense = 0;
  const netInterestAndOtherExpense = otherIncome - interestExpense;

  const earningsBeforeTaxEBT =
    yr.labaSebelumPajak !== undefined && yr.labaSebelumPajak !== 0
      ? yr.labaSebelumPajak
      : operatingIncomeEBIT + netInterestAndOtherExpense;

  const fiscalCorrection = 0;
  const taxableIncomePhKP = Math.max(0, earningsBeforeTaxEBT + fiscalCorrection);

  const labaBersihActual = yr.labaBersih || 0;
  const corporateTaxExpense =
    yr.bebanPajak && yr.bebanPajak > 0
      ? yr.bebanPajak
      : earningsBeforeTaxEBT > 0 &&
          labaBersihActual > 0 &&
          earningsBeforeTaxEBT > labaBersihActual
        ? Math.max(0, earningsBeforeTaxEBT - labaBersihActual)
        : taxableIncomePhKP > 0
          ? Math.round(taxableIncomePhKP * 0.22)
          : 0;

  const netIncome =
    yr.labaBersih !== undefined && yr.labaBersih !== 0
      ? yr.labaBersih
      : earningsBeforeTaxEBT - corporateTaxExpense;
  const netMarginPct = revenue > 0 ? Number(((netIncome / revenue) * 100).toFixed(2)) : 0;

  return {
    year: yr.year,
    revenue,
    cogs,
    grossProfit,
    grossMarginPct,
    sellingExpense,
    adminExpense,
    depreciationExpense,
    totalOpex,
    operatingIncomeEBIT,
    ebitMarginPct,
    ebitda,
    ebitdaMarginPct,
    otherIncome,
    interestExpense,
    netInterestAndOtherExpense,
    earningsBeforeTaxEBT,
    fiscalCorrection: Math.max(0, fiscalCorrection),
    taxableIncomePhKP,
    corporateTaxExpense,
    netIncome,
    netMarginPct,
  };
}

/**
 * Menghitung baseline rasio biaya historis & tren Penghasilan Lain-lain dari Laporan Laba Rugi SPT Form 8A
 * secara ketat pada Basis T-1 (tanpa melihat data setelah T-1).
 */
export function calculateHistoricalCostBaselines(
  yearsData: ComputedNeracaYear[],
  fallbackHistoricalYears: HistoricalYearRecord[] = [],
  referenceYear?: number
) {
  const sortedAll = resolveEligibleNeracaYears(yearsData, fallbackHistoricalYears, referenceYear);
  const recent3Years = sortedAll.slice(-3);
  const latest = sortedAll[sortedAll.length - 1];
  const nRecent = recent3Years.length > 0 ? recent3Years.length : 1;

  // 1. Ekstrak tren historis Pos Penghasilan / (Beban) Lain-lain dari SPT Form 8A
  const allOtherIncomes = sortedAll.map((yr) => extractHistoricalOtherIncome(yr));
  const recentOtherIncomes = recent3Years.map((yr) => extractHistoricalOtherIncome(yr));
  const nonZeroOtherIncomes = allOtherIncomes.filter((v) => v !== 0);
  const latestOtherIncomeNominal = latest ? extractHistoricalOtherIncome(latest) : 0;

  const avgOtherIncomeNominal =
    nonZeroOtherIncomes.length > 0
      ? Math.round(
          nonZeroOtherIncomes.reduce((acc, v) => acc + v, 0) / nonZeroOtherIncomes.length
        )
      : 0;

  const recentNonZeroOther = recentOtherIncomes.filter((v) => v !== 0);
  const avgRecentOtherNominal =
    recentNonZeroOther.length > 0
      ? Math.round(
          recentNonZeroOther.reduce((acc, v) => acc + v, 0) / recentNonZeroOther.length
        )
      : avgOtherIncomeNominal;

  const baselinePassiveOtherNominal =
    latestOtherIncomeNominal !== 0 ? latestOtherIncomeNominal : avgRecentOtherNominal;

  // Hitung tren pertumbuhan historis (CAGR) Penghasilan Lain-lain dari SPT Form 8A
  let otherIncomeGrowthPct = 3.5;
  const positiveOtherSeries = allOtherIncomes.filter((v) => v > 0);
  if (positiveOtherSeries.length >= 2) {
    const firstVal = positiveOtherSeries[0];
    const lastVal = positiveOtherSeries[positiveOtherSeries.length - 1];
    const periods = positiveOtherSeries.length - 1;
    if (firstVal > 0 && lastVal > 0 && periods > 0) {
      const rawCagr = (Math.pow(lastVal / firstVal, 1 / periods) - 1) * 100;
      if (isFinite(rawCagr)) {
        const clamped = Number(Math.max(-8, Math.min(15, rawCagr)).toFixed(2));
        otherIncomeGrowthPct = clamped > 0 ? clamped : 2.5;
      }
    }
  }

  // Hitung rata-rata OPEX aktual & Penyusutan aktual dari SPT Form 8A
  const sumActualOpex = recent3Years.reduce(
    (acc, yr) =>
      acc + Math.max(0, (yr.bebanUmumDanAdministrasi || 0) + (yr.bebanPenjualan || 0)),
    0
  );
  const latestActualOpex = latest
    ? Math.max(0, (latest.bebanUmumDanAdministrasi || 0) + (latest.bebanPenjualan || 0))
    : 0;
  const avgFixedAdminNominal =
    latestActualOpex > 0 ? latestActualOpex : Math.round(sumActualOpex / nRecent);

  const sumActualDepr = recent3Years.reduce(
    (acc, yr) =>
      acc +
      ((yr.akumulasiPenyusutan || 0) > 0 && (yr.totalAktivaTetapBersih || 0) > 0
        ? Math.round((yr.akumulasiPenyusutan || 0) * 0.1)
        : 0),
    0
  );
  const avgActualDepr = Math.round(sumActualDepr / nRecent);

  const baseYearActuals = latest ? buildBaseYearActuals(latest) : undefined;

  const totalSales3Yr = recent3Years.reduce(
    (sum, yr) => sum + Math.max(0, yr.penjualanBersih || 0),
    0
  );
  const isPassive =
    (recent3Years.length > 0 && totalSales3Yr / recent3Years.length === 0) ||
    !latest ||
    (latest.penjualanBersih || 0) <= 0;

  const validYears = sortedAll.filter((d) => (d.penjualanBersih || 0) > 0);

  if (isPassive || validYears.length === 0) {
    return {
      avgCogsPercent: 0,
      avgGrossMargin: 0,
      avgSellingPercent: 0,
      avgAdminPercent: 0,
      avgOpexPercent: 0,
      avgEbitMargin: 0,
      avgNetMargin: 0,
      avgEffectiveTaxRate: 22.0,
      avgDepreciation: avgActualDepr,
      latestYear: latest ? latest.year : (referenceYear ?? new Date().getFullYear() - 1),
      latestSales: latest ? latest.penjualanBersih || 0 : 0,
      isPassiveEntity: sortedAll.length > 0,
      avgFixedAdminNominal,
      avgPassiveFinancialIncomeNominal: baselinePassiveOtherNominal,
      latestOtherIncomeNominal,
      avgOtherIncomeNominal,
      otherIncomeGrowthPct,
      latestInterestExpenseNominal: 0,
      netOtherPct: 0,
      baseYearActuals,
    };
  }

  let totalCogsPct = 0;
  let totalSellingPct = 0;
  let totalAdminPct = 0;
  let totalEbitPct = 0;
  let totalNetPct = 0;
  let totalTaxRate = 0;
  let totalDepreciation = 0;
  let count = 0;
  let taxCount = 0;

  for (const yr of validYears) {
    const sales = yr.penjualanBersih || 0;
    if (sales <= 0) continue;

    const cogs = yr.hpp || sales - (yr.labaKotor || 0);
    const selling = yr.bebanPenjualan || 0;
    const admin = yr.bebanUmumDanAdministrasi || 0;
    const ebit = yr.labaUsaha || sales - cogs - selling - admin;
    const ebt = yr.labaSebelumPajak || ebit + extractHistoricalOtherIncome(yr);
    const tax = yr.bebanPajak || 0;
    const net = yr.labaBersih || yr.labaDitahanTahunIni || ebt - tax;

    totalCogsPct += (cogs / sales) * 100;
    totalSellingPct += (selling / sales) * 100;
    totalAdminPct += (admin / sales) * 100;
    totalEbitPct += (ebit / sales) * 100;
    totalNetPct += (net / sales) * 100;
    totalDepreciation += yr.akumulasiPenyusutan > 0 ? yr.akumulasiPenyusutan * 0.15 : 0;

    if (ebt > 0 && tax > 0) {
      totalTaxRate += (tax / ebt) * 100;
      taxCount++;
    }

    count++;
  }

  const n = count > 0 ? count : 1;
  const avgCogsPercent = Number((totalCogsPct / n).toFixed(2));
  const avgGrossMargin = Number((100 - avgCogsPercent).toFixed(2));
  const avgSellingPercent = Number((totalSellingPct / n).toFixed(2));
  const avgAdminPercent = Number((totalAdminPct / n).toFixed(2));
  const avgOpexPercent = Number((avgSellingPercent + avgAdminPercent).toFixed(2));
  const avgEbitMargin = Number((totalEbitPct / n).toFixed(2));
  const avgNetMargin = Number((totalNetPct / n).toFixed(2));
  const avgEffectiveTaxRate =
    taxCount > 0 ? Number((totalTaxRate / taxCount).toFixed(2)) : 22.0;

  const latestValid = validYears[validYears.length - 1];
  const latestValidSales = latestValid.penjualanBersih || 0;
  const netOtherPct =
    latestValidSales > 0
      ? Number(((baselinePassiveOtherNominal / latestValidSales) * 100).toFixed(2))
      : 0;

  return {
    avgCogsPercent,
    avgGrossMargin,
    avgSellingPercent,
    avgAdminPercent,
    avgOpexPercent,
    avgEbitMargin,
    avgNetMargin,
    avgEffectiveTaxRate,
    avgDepreciation: Math.round(totalDepreciation / n),
    latestYear: latestValid.year,
    latestSales: latestValid.penjualanBersih || 0,
    isPassiveEntity: false,
    avgFixedAdminNominal: Math.round((latestValid.penjualanBersih || 0) * 0.035),
    avgPassiveFinancialIncomeNominal: baselinePassiveOtherNominal,
    latestOtherIncomeNominal,
    avgOtherIncomeNominal,
    otherIncomeGrowthPct,
    latestInterestExpenseNominal: 0,
    netOtherPct,
    baseYearActuals,
  };
}

/**
 * Menyusun default konfigurasi Cost Drivers selaras dengan SPT Form 8A
 * dan rujukan awal dari Tahap 2 (Inflasi BI, suku bunga kredit, tarif PPh Badan Basis T-1).
 */
export function getDefaultCostDriversConfig(
  historical: ReturnType<typeof calculateHistoricalCostBaselines>,
  stage2Reference?: {
    inflationPct?: number;
    loanInterestRatePct?: number;
    corporateTaxRatePct?: number;
  }
): ProformaCostDriversConfig {
  const baselineOtherNominal =
    historical.avgPassiveFinancialIncomeNominal ||
    historical.latestOtherIncomeNominal ||
    historical.avgOtherIncomeNominal ||
    0;
  const baselineOtherGrowth = historical.otherIncomeGrowthPct ?? 3.5;
  const inflationIdx =
    stage2Reference?.inflationPct && stage2Reference.inflationPct > 0
      ? Number(stage2Reference.inflationPct.toFixed(2))
      : 2.5;
  const loanRate =
    stage2Reference?.loanInterestRatePct && stage2Reference.loanInterestRatePct > 0
      ? Number(stage2Reference.loanInterestRatePct.toFixed(2))
      : 8.65;
  const taxRate =
    stage2Reference?.corporateTaxRatePct && stage2Reference.corporateTaxRatePct > 0
      ? Number(stage2Reference.corporateTaxRatePct.toFixed(2))
      : 22.0;

  if (historical.isPassiveEntity || historical.latestSales <= 0) {
    return {
      cogsPercentOfSales: 0,
      cogsEfficiencyTrendBps: 0,
      variableSellingPercent: 0,
      fixedAdminBaseNominal: historical.avgFixedAdminNominal ?? 0,
      fixedAdminInflationIndex: inflationIdx,
      variableAdminPercent: 0,
      annualDepreciationNominal: historical.avgDepreciation ?? 0,
      capexPercentOfSales: 0,
      depreciationOnNewCapexPercent: 12.5,
      loanInterestRatePercent: loanRate,
      netOtherExpensePercent: 0,
      passiveFinancialIncomeNominal: baselineOtherNominal,
      passiveIncomeGrowthPct: baselineOtherGrowth,
      annualInterestExpenseNominal: historical.latestInterestExpenseNominal ?? 0,
      corporateTaxRate: taxRate,
      usePasal31E: false,
      fiscalCorrectionPercentOfOpex: 2.5,
      activeScenario: 'Base Case',
    };
  }

  return {
    cogsPercentOfSales: historical.avgCogsPercent > 0 ? historical.avgCogsPercent : 51.5,
    cogsEfficiencyTrendBps: 0,
    variableSellingPercent: historical.avgSellingPercent > 0 ? historical.avgSellingPercent : 1.5,
    fixedAdminBaseNominal: Math.round(historical.latestSales * 0.035),
    fixedAdminInflationIndex: inflationIdx,
    variableAdminPercent: Math.max(1.0, Number((historical.avgAdminPercent * 0.4).toFixed(2))),
    annualDepreciationNominal: historical.avgDepreciation > 0 ? historical.avgDepreciation : 0,
    capexPercentOfSales: 2.5,
    depreciationOnNewCapexPercent: 12.5,
    loanInterestRatePercent: loanRate,
    netOtherExpensePercent: 0,
    passiveFinancialIncomeNominal: baselineOtherNominal,
    passiveIncomeGrowthPct: baselineOtherGrowth,
    annualInterestExpenseNominal: historical.latestInterestExpenseNominal ?? 0,
    corporateTaxRate: taxRate,
    usePasal31E: false,
    fiscalCorrectionPercentOfOpex: 3.0,
    activeScenario: 'Base Case',
  };
}

/**
 * Menghitung Pro Forma Laba Rugi untuk satu skenario pendapatan (Tahun T s.d. T+4)
 */
function calculateScenarioProforma(
  scenarioName: 'Base Case' | 'Optimistis' | 'Pesimistis',
  revenueRows: { yearNumber: number; label: string; revenue: number; growthPct: number }[],
  drivers: ProformaCostDriversConfig,
  baseRevenue: number,
  historical: ReturnType<typeof calculateHistoricalCostBaselines>
): ProformaScenarioResult {
  const years: ProformaYearMetrics[] = [];
  let cumCapex = 0;

  // Penyesuaian sensitivitas pertumbuhan Pendapatan Lain-lain antar skenario
  const scenarioGrowthSpread =
    scenarioName === 'Optimistis' ? 1.0 : scenarioName === 'Pesimistis' ? -1.0 : 0;

  const historicalOtherBase =
    historical.avgPassiveFinancialIncomeNominal ||
    historical.latestOtherIncomeNominal ||
    historical.avgOtherIncomeNominal ||
    0;
  const effectiveOtherBaseNominal =
    drivers.passiveFinancialIncomeNominal !== undefined
      ? drivers.passiveFinancialIncomeNominal
      : historicalOtherBase;

  const configuredOtherGrowth =
    drivers.passiveIncomeGrowthPct !== undefined
      ? drivers.passiveIncomeGrowthPct
      : (historical.otherIncomeGrowthPct ?? 3.5);
  const effectiveOtherGrowthPct = configuredOtherGrowth + scenarioGrowthSpread;

  for (let i = 0; i < revenueRows.length; i++) {
    const yearIndex = i + 1;
    const r = revenueRows[i];
    const revenue = Math.max(0, r.revenue || 0);
    const revGrowth = r.growthPct || 0;
    const isZeroRevenue = revenue <= 0;

    // 1. COGS / HPP & Laba Kotor (Gross Profit)
    const cogsPct = isZeroRevenue
      ? 0
      : Math.max(0, drivers.cogsPercentOfSales - (drivers.cogsEfficiencyTrendBps * i) / 100);
    const cogs = isZeroRevenue ? 0 : Math.round((revenue * cogsPct) / 100);
    const grossProfit = revenue - cogs;
    const grossProfitMargin = revenue > 0 ? (grossProfit / revenue) * 100 : 0;

    // 2. OPEX Breakdown (Beban Penjualan, Beban Umum & Administrasi, Penyusutan)
    const sellingExpense = isZeroRevenue
      ? 0
      : Math.round((revenue * drivers.variableSellingPercent) / 100);
    const sellingExpensePercent = revenue > 0 ? (sellingExpense / revenue) * 100 : 0;

    const effectiveFixedAdminBase =
      drivers.fixedAdminBaseNominal !== undefined
        ? drivers.fixedAdminBaseNominal
        : (historical.avgFixedAdminNominal || 0);
    const inflationFactor = Math.pow(
      1 + (drivers.fixedAdminInflationIndex || 0) / 100,
      yearIndex
    );
    const fixedAdmin = Math.round(effectiveFixedAdminBase * inflationFactor);
    const variableAdmin = isZeroRevenue
      ? 0
      : Math.round((revenue * (drivers.variableAdminPercent || 0)) / 100);
    const adminExpense = fixedAdmin + variableAdmin;
    const adminExpensePercent = revenue > 0 ? (adminExpense / revenue) * 100 : 0;

    const annualCapex = isZeroRevenue
      ? 0
      : Math.round((revenue * (drivers.capexPercentOfSales || 0)) / 100);
    cumCapex += annualCapex;
    const depFromNewCapex = Math.round(
      (cumCapex * (drivers.depreciationOnNewCapexPercent || 12.5)) / 100
    );
    const depreciationExpense = Math.max(
      0,
      (drivers.annualDepreciationNominal || 0) + depFromNewCapex
    );

    const totalOpex = sellingExpense + adminExpense + depreciationExpense;
    const opexPercent = revenue > 0 ? (totalOpex / revenue) * 100 : 0;

    // 3. Laba Usaha / Operasional (EBIT) & EBITDA
    const operatingIncomeEBIT = grossProfit - totalOpex;
    const ebitMargin = revenue > 0 ? (operatingIncomeEBIT / revenue) * 100 : 0;
    const ebitda = operatingIncomeEBIT + depreciationExpense;
    const ebitdaMargin = revenue > 0 ? (ebitda / revenue) * 100 : 0;

    // 4. Proyeksi Pendapatan / (Beban) Lain-lain & Beban Bunga
    let otherIncome = 0;
    if (effectiveOtherBaseNominal !== 0) {
      otherIncome = Math.round(
        effectiveOtherBaseNominal * Math.pow(1 + effectiveOtherGrowthPct / 100, yearIndex)
      );
      if (!isZeroRevenue && drivers.netOtherExpensePercent && drivers.netOtherExpensePercent !== 0) {
        otherIncome += Math.round((revenue * drivers.netOtherExpensePercent) / 100);
      }
    } else if (!isZeroRevenue && drivers.netOtherExpensePercent) {
      otherIncome = Math.round((revenue * drivers.netOtherExpensePercent) / 100);
    }

    const interestExpense = Math.max(0, Math.round(drivers.annualInterestExpenseNominal || 0));
    const netInterestAndOtherExpense = otherIncome - interestExpense;

    // 5. Laba Sebelum Pajak (EBT) = EBIT + Proyeksi Pendapatan Lain-lain - Beban Bunga
    const earningsBeforeTaxEBT = operatingIncomeEBIT + otherIncome - interestExpense;
    const totalGrossBase = revenue > 0 ? revenue : Math.max(1, Math.abs(otherIncome));
    const ebtMargin = (earningsBeforeTaxEBT / totalGrossBase) * 100;

    // 6. Rekonsiliasi Fiskal, Penghasilan Kena Pajak (PhKP) & Beban PPh Badan
    const fiscalCorrection = Math.round(
      (totalOpex * Math.max(0, drivers.fiscalCorrectionPercentOfOpex || 0)) / 100
    );
    const rawPhKP = earningsBeforeTaxEBT + fiscalCorrection;
    const taxableIncomePhKP = Math.max(0, rawPhKP);

    let corporateTaxExpense = 0;
    const statutoryTaxRate = drivers.corporateTaxRate > 0 ? drivers.corporateTaxRate : 22.0;

    if (taxableIncomePhKP > 0) {
      const totalGrossCirculation = revenue + Math.max(0, otherIncome);
      if (drivers.usePasal31E && totalGrossCirculation > 0 && totalGrossCirculation <= 50000000000) {
        if (totalGrossCirculation <= 4800000000) {
          corporateTaxExpense = Math.round(taxableIncomePhKP * (statutoryTaxRate / 200));
        } else {
          const portionDiscounted = Math.min(
            taxableIncomePhKP,
            (4800000000 / totalGrossCirculation) * taxableIncomePhKP
          );
          const portionNormal = taxableIncomePhKP - portionDiscounted;
          corporateTaxExpense = Math.round(
            portionDiscounted * (statutoryTaxRate / 200) +
              portionNormal * (statutoryTaxRate / 100)
          );
        }
      } else {
        corporateTaxExpense = Math.round(taxableIncomePhKP * (statutoryTaxRate / 100));
      }
    }

    const effectiveTaxRate =
      earningsBeforeTaxEBT > 0 ? (corporateTaxExpense / earningsBeforeTaxEBT) * 100 : 0;

    // 7. Laba Bersih Setelah Pajak (Net Income / EAT)
    const netIncome = earningsBeforeTaxEBT - corporateTaxExpense;
    const netProfitMargin = (netIncome / totalGrossBase) * 100;

    years.push({
      yearIndex,
      yearNumber: r.yearNumber,
      label: r.label,
      revenue,
      revenueGrowthPct: revGrowth,
      cogs,
      cogsPercent: Number(cogsPct.toFixed(2)),
      grossProfit,
      grossProfitMargin: Number(grossProfitMargin.toFixed(2)),
      sellingExpense,
      sellingExpensePercent: Number(sellingExpensePercent.toFixed(2)),
      adminExpense,
      adminExpensePercent: Number(adminExpensePercent.toFixed(2)),
      depreciationExpense,
      totalOpex,
      opexPercent: Number(opexPercent.toFixed(2)),
      operatingIncomeEBIT,
      ebitMargin: Number(ebitMargin.toFixed(2)),
      ebitda,
      ebitdaMargin: Number(ebitdaMargin.toFixed(2)),
      otherIncome,
      otherIncomeGrowthPct: Number(effectiveOtherGrowthPct.toFixed(2)),
      interestExpense,
      netInterestAndOtherExpense,
      nonOperatingIncomeExpense: netInterestAndOtherExpense,
      earningsBeforeTaxEBT,
      ebt: earningsBeforeTaxEBT,
      ebtMargin: Number(ebtMargin.toFixed(2)),
      fiscalCorrection,
      taxableIncomePhKP,
      corporateTaxExpense,
      effectiveTaxRate: Number(effectiveTaxRate.toFixed(2)),
      netIncome,
      netProfitMargin: Number(netProfitMargin.toFixed(2)),
    });
  }

  // Summary Metrics (5-Year Totals & Averages)
  const lastYear = years[years.length - 1];
  const firstYear = years[0];
  const cagr5YearRevenue =
    baseRevenue > 0 && lastYear
      ? (Math.pow(lastYear.revenue / baseRevenue, 1 / 5) - 1) * 100
      : 0;
  const baseNet =
    historical.baseYearActuals?.netIncome && historical.baseYearActuals.netIncome > 0
      ? historical.baseYearActuals.netIncome
      : firstYear?.netIncome || 0;
  const cagr5YearNetIncome =
    baseNet > 0 && lastYear && lastYear.netIncome > 0
      ? (Math.pow(lastYear.netIncome / baseNet, 1 / 5) - 1) * 100
      : 0;

  const total5YearRevenue = years.reduce((acc, y) => acc + y.revenue, 0);
  const total5YearCogs = years.reduce((acc, y) => acc + y.cogs, 0);
  const total5YearGrossProfit = years.reduce((acc, y) => acc + y.grossProfit, 0);
  const total5YearSellingExpense = years.reduce((acc, y) => acc + y.sellingExpense, 0);
  const total5YearAdminExpense = years.reduce((acc, y) => acc + y.adminExpense, 0);
  const total5YearDepreciation = years.reduce((acc, y) => acc + y.depreciationExpense, 0);
  const total5YearOpex = years.reduce((acc, y) => acc + y.totalOpex, 0);
  const total5YearEBIT = years.reduce((acc, y) => acc + y.operatingIncomeEBIT, 0);
  const total5YearEBITDA = years.reduce((acc, y) => acc + y.ebitda, 0);
  const total5YearOtherIncome = years.reduce((acc, y) => acc + y.otherIncome, 0);
  const total5YearInterestExpense = years.reduce((acc, y) => acc + y.interestExpense, 0);
  const total5YearNetOther = years.reduce((acc, y) => acc + y.netInterestAndOtherExpense, 0);
  const total5YearEBT = years.reduce((acc, y) => acc + y.earningsBeforeTaxEBT, 0);
  const total5YearFiscalCorrection = years.reduce((acc, y) => acc + y.fiscalCorrection, 0);
  const total5YearPhKP = years.reduce((acc, y) => acc + y.taxableIncomePhKP, 0);
  const total5YearTax = years.reduce((acc, y) => acc + y.corporateTaxExpense, 0);
  const total5YearNetIncome = years.reduce((acc, y) => acc + y.netIncome, 0);

  const totalDenominator =
    total5YearRevenue > 0 ? total5YearRevenue : Math.max(1, Math.abs(total5YearOtherIncome));
  const avgGrossMargin =
    total5YearRevenue > 0 ? (total5YearGrossProfit / total5YearRevenue) * 100 : 0;
  const avgEbitdaMargin =
    total5YearRevenue > 0 ? (total5YearEBITDA / total5YearRevenue) * 100 : 0;
  const avgEbitMargin =
    total5YearRevenue > 0 ? (total5YearEBIT / total5YearRevenue) * 100 : 0;
  const avgNetMargin = (total5YearNetIncome / totalDenominator) * 100;

  return {
    scenarioName,
    years,
    cagr5YearRevenue: Number(cagr5YearRevenue.toFixed(2)),
    cagr5YearNetIncome: Number(cagr5YearNetIncome.toFixed(2)),
    total5YearRevenue,
    total5YearCogs,
    total5YearGrossProfit,
    total5YearSellingExpense,
    total5YearAdminExpense,
    total5YearDepreciation,
    total5YearOpex,
    total5YearEBIT,
    total5YearEBITDA,
    total5YearOtherIncome,
    total5YearInterestExpense,
    total5YearNetOther,
    total5YearEBT,
    total5YearFiscalCorrection,
    total5YearPhKP,
    total5YearTax,
    total5YearNetIncome,
    avgGrossMargin: Number(avgGrossMargin.toFixed(2)),
    avgEbitdaMargin: Number(avgEbitdaMargin.toFixed(2)),
    avgEbitMargin: Number(avgEbitMargin.toFixed(2)),
    avgNetMargin: Number(avgNetMargin.toFixed(2)),
  };
}

/**
 * Menghitung Pro Forma Income Statement Lengkap untuk 3 Skenario
 * terhubung langsung dengan output modul Proyeksi Pendapatan (Basis T-1 -> Tahun T s.d. T+4).
 */
export function calculateProFormaIncomeStatement(params: {
  projectionRows: ProjectionYearRow[];
  baseYear: number;
  baseRevenue: number;
  historicalYearsData: ComputedNeracaYear[];
  fallbackHistoricalYears?: HistoricalYearRecord[];
  referenceYear?: number;
  stage2Reference?: {
    inflationPct?: number;
    loanInterestRatePct?: number;
    corporateTaxRatePct?: number;
  };
  customDrivers?: Partial<ProformaCostDriversConfig>;
  companyName?: string;
}): ProFormaIncomeStatementResult {
  const {
    projectionRows,
    baseYear,
    baseRevenue,
    historicalYearsData,
    fallbackHistoricalYears = [],
    referenceYear,
    stage2Reference,
    customDrivers,
    companyName = 'Wajib Pajak',
  } = params;

  const historical = calculateHistoricalCostBaselines(
    historicalYearsData,
    fallbackHistoricalYears,
    referenceYear
  );
  const defaultDrivers = getDefaultCostDriversConfig(historical, stage2Reference);

  const drivers: ProformaCostDriversConfig = {
    ...defaultDrivers,
    ...(customDrivers || {}),
    passiveFinancialIncomeNominal:
      customDrivers?.passiveFinancialIncomeNominal !== undefined
        ? customDrivers.passiveFinancialIncomeNominal
        : defaultDrivers.passiveFinancialIncomeNominal,
    passiveIncomeGrowthPct:
      customDrivers?.passiveIncomeGrowthPct !== undefined
        ? customDrivers.passiveIncomeGrowthPct
        : defaultDrivers.passiveIncomeGrowthPct,
    fixedAdminBaseNominal:
      customDrivers?.fixedAdminBaseNominal !== undefined
        ? customDrivers.fixedAdminBaseNominal
        : defaultDrivers.fixedAdminBaseNominal,
  };

  const baseRows = projectionRows.map((r) => ({
    yearNumber: r.yearNumber,
    label: r.label,
    revenue: r.baseCase.revenue,
    growthPct: r.baseCase.growthPct,
  }));

  const optRows = projectionRows.map((r) => ({
    yearNumber: r.yearNumber,
    label: r.label,
    revenue: r.optimistic.revenue,
    growthPct: r.optimistic.growthPct,
  }));

  const pessRows = projectionRows.map((r) => ({
    yearNumber: r.yearNumber,
    label: r.label,
    revenue: r.pessimistic.revenue,
    growthPct: r.pessimistic.growthPct,
  }));

  const baseCase = calculateScenarioProforma(
    'Base Case',
    baseRows,
    drivers,
    baseRevenue,
    historical
  );
  const optimistic = calculateScenarioProforma(
    'Optimistis',
    optRows,
    drivers,
    baseRevenue,
    historical
  );
  const pessimistic = calculateScenarioProforma(
    'Pesimistis',
    pessRows,
    drivers,
    baseRevenue,
    historical
  );

  const taxAuditTrail = generateProformaTaxAuditTrail({
    companyName,
    baseYear,
    historical,
    drivers,
    baseCase,
    optimistic,
    pessimistic,
  });

  return {
    baseYear,
    baseRevenue,
    historicalBaseline: historical,
    driversConfig: drivers,
    baseCase,
    optimistic,
    pessimistic,
    taxAuditTrail,
  };
}

/**
 * Menyusun Narasi Kepatuhan & Defensibilitas Pajak untuk Laba Rugi Proforma
 */
function generateProformaTaxAuditTrail(params: {
  companyName: string;
  baseYear: number;
  historical: ReturnType<typeof calculateHistoricalCostBaselines>;
  drivers: ProformaCostDriversConfig;
  baseCase: ProformaScenarioResult;
  optimistic: ProformaScenarioResult;
  pessimistic: ProformaScenarioResult;
}): ProformaTaxAuditTrail {
  const { companyName, baseYear, historical, drivers, baseCase } = params;

  const fmtAuditSignedRp = (n: number) => {
    const rounded = Math.round(n);
    if (rounded < 0) return `(Rp ${Math.abs(rounded).toLocaleString('id-ID')})`;
    return `Rp ${rounded.toLocaleString('id-ID')}`;
  };

  return {
    dasarHukum: [
      'SPI 330 - Penilaian Bisnis (Pendekatan Pendapatan / Income Capitalization & Discounted Cash Flow)',
      'PMK No. 79 Tahun 2023 tentang Tata Cara Penilaian untuk Tujuan Perpajakan',
      "PMK No. 172 Tahun 2023 - Penerapan Prinsip Kewajaran dan Kelaziman Usaha (PKKU / Arm's Length Principle)",
      'UU No. 7 Tahun 2021 (UU Harmonisasi Peraturan Perpajakan / UU HPP) - Tarif PPh Badan Pasal 17 ayat (1) huruf b (22%)',
      'Pasal 6 ayat (1) dan Pasal 9 ayat (1) UU PPh - Ketentuan Biaya yang Dapat/Tidak Dapat Dikurangkan (Deductible vs Non-Deductible)',
      'SE-54/PJ/2016 - Petunjuk Teknis Penilaian Properti, Penilaian Bisnis, dan Penilaian Aset Takberwujud untuk Tujuan Perpajakan',
    ],
    justifikasiHPPdanGrossMargin:
      historical.latestSales && historical.latestSales > 0
        ? `Harga Pokok Penjualan (HPP) untuk ${companyName} diproyeksikan menggunakan proporsi ${drivers.cogsPercentOfSales.toFixed(2)}% dari Penjualan Bersih (historis SPT Lampiran 8A hingga T-1 = ${baseYear}: ${historical.avgCogsPercent.toFixed(2)}%), menghasilkan rata-rata Marjin Laba Kotor (GPM) sebesar ${baseCase.avgGrossMargin.toFixed(2)}%.`
        : `Berdasarkan Transkrip Kutipan Elemen Laporan Keuangan SPT Tahunan PPh Badan (Form 8A) hingga Basis T-1 (${baseYear}), Wajib Pajak tidak mencatatkan penjualan operasional komersial (Penjualan Bersih = Rp 0), sehingga HPP dan Laba Kotor ditetapkan sebesar Rp 0 selaras dengan fakta historis SPT.`,
    justifikasiOpexDanOperatingMargin: `Beban Operasional (OPEX) disusun mengacu pada realisasi Beban Penjualan (${drivers.variableSellingPercent.toFixed(2)}% dari penjualan), Beban Umum & Administrasi tetap (basis Rp ${(drivers.fixedAdminBaseNominal || 0).toLocaleString('id-ID')} dengan indeksasi inflasi ${drivers.fixedAdminInflationIndex.toFixed(2)}%/thn ditambah komponen variabel ${drivers.variableAdminPercent.toFixed(2)}%), serta Beban Penyusutan aset eksisting (Rp ${(drivers.annualDepreciationNominal || 0).toLocaleString('id-ID')}/thn) dan penyusutan CapEx baru (${drivers.capexPercentOfSales.toFixed(1)}% dari penjualan). Struktur ini menghasilkan rata-rata EBITDA Margin ${baseCase.avgEbitdaMargin.toFixed(2)}% dan EBIT Margin ${baseCase.avgEbitMargin.toFixed(2)}%.`,
    perlakuanFiskalDanPajakBadan: `Alur Laba Sebelum Pajak (EBT) dan PPh Badan diselaraskan penuh dengan SPT Form 8A (Basis T-1 = ${baseYear}):
- Proyeksi (+/−) Pendapatan / (Beban) Lain-lain Neto (Pos 10 SPT Form 8A): Mengacu pada basis ${fmtAuditSignedRp(drivers.passiveFinancialIncomeNominal || 0)} (${(drivers.passiveFinancialIncomeNominal || 0) < 0 ? 'Beban Lain-lain Neto / pengurang EBT' : (drivers.passiveFinancialIncomeNominal || 0) > 0 ? 'Pendapatan Lain-lain Neto / penambah EBT' : 'Netral'}) dengan pertumbuhan ${(drivers.passiveIncomeGrowthPct ?? 3.5).toFixed(2)}%/thn (Total 5 Tahun Base Case: ${fmtAuditSignedRp(baseCase.total5YearOtherIncome)}).
- (−) Beban Bunga Pinjaman: Rp ${(drivers.annualInterestExpenseNominal || 0).toLocaleString('id-ID')}/thn (Total 5 Tahun: (Rp ${baseCase.total5YearInterestExpense.toLocaleString('id-ID')})).
- Laba Sebelum Pajak (EBT): Dihitung presisi dengan rumus EBT = EBIT + Pendapatan/(Beban) Lain-lain Neto − Beban Bunga, di mana nilai negatif/dalam kurung mengurangi EBT (Total EBT 5 Tahun: ${fmtAuditSignedRp(baseCase.total5YearEBT)}).
- Penghasilan Kena Pajak (PhKP) & PPh Badan (${drivers.corporateTaxRate}%${drivers.usePasal31E ? ' dengan Fasilitas Pasal 31E' : ''}): Memperhitungkan Koreksi Fiskal Positif sebesar ${drivers.fiscalCorrectionPercentOfOpex.toFixed(1)}% dari OPEX dan menerapkan tarif PPh Badan secara proporsional atas PhKP positif, menghasilkan Laba Bersih Setelah Pajak (EAT) total 5 tahun sebesar ${fmtAuditSignedRp(baseCase.total5YearNetIncome)} (rata-rata Net Margin ${baseCase.avgNetMargin.toFixed(2)}%).`,
    pengujianTNMMDanPLI: `Proyeksi Laba Rugi Proforma mempertahankan konsistensi antara kapasitas penghasilan historis pada SPT Form 8A Basis T-1 (${baseYear}) dengan proyeksi arus kas masa depan (${baseYear + 1} s.d. ${baseYear + 5}), sehingga memenuhi prinsip kewajaran dan kelaziman usaha (PKKU).`,
    kesimpulanKepatuhanTransferPricing: `Kertas kerja Laba Rugi Proforma 5 tahun untuk ${companyName} telah selaras dengan Transkrip SPT Form 8A dan ketentuan UU HPP (PPh Badan ${drivers.corporateTaxRate}%), sehingga menghasilkan Laba Bersih (EAT), EBITDA, dan EBIT yang akurat dan kredibel sebagai basis Proyeksi Neraca dan penilaian saham.`,
  };
}

/**
 * Helper untuk menyalin tabel Laba Rugi Proforma ke format Markdown
 */
export function generateProformaMarkdownTable(
  result: ProFormaIncomeStatementResult,
  activeScenario: 'Base Case' | 'Optimistis' | 'Pesimistis' = 'Base Case'
): string {
  const data =
    activeScenario === 'Base Case'
      ? result.baseCase
      : activeScenario === 'Optimistis'
        ? result.optimistic
        : result.pessimistic;

  const baseActual = result.historicalBaseline.baseYearActuals;

  const fmtSignedRp = (n: number) => {
    const rounded = Math.round(n);
    if (rounded < 0) return `(Rp ${Math.abs(rounded).toLocaleString('id-ID')})`;
    return `Rp ${rounded.toLocaleString('id-ID')}`;
  };
  const fmtExpRp = (n: number) => {
    const rounded = Math.abs(Math.round(n));
    if (rounded === 0) return `Rp 0`;
    return `(Rp ${rounded.toLocaleString('id-ID')})`;
  };
  const fmtPct = (n: number) => `${n.toFixed(2)}%`;

  let md = `### LAPORAN LABA RUGI PROFORMA (PRO FORMA INCOME STATEMENT - 5 TAHUN)\n`;
  md += `**Skenario:** ${data.scenarioName} | **Tarif PPh Badan:** ${result.driversConfig.corporateTaxRate}%\n`;
  md += `**Tahun Dasar (T-1 = ${result.baseYear}):** Penjualan Bersih ${fmtSignedRp(result.baseRevenue)} | Pendapatan/(Beban) Lain-lain Neto ${fmtSignedRp(baseActual?.otherIncome ?? result.driversConfig.passiveFinancialIncomeNominal ?? 0)}\n`;
  md += `*Konvensi tanda: nilai dalam tanda kurung (Rp …) merupakan beban/pengurang atau rugi; nilai positif tanpa kurung merupakan pendapatan/penambah atau laba.*\n\n`;

  md += `| Pos Laporan Laba Rugi Proforma | Basis (${result.baseYear}) | ${data.years.map((y) => y.label).join(' | ')} | Total / Rata-rata 5 Tahun |\n`;
  md += `| :--- | ---: | ${data.years.map(() => '---:').join(' | ')} | ---: |\n`;

  md += `| **1. Penjualan Bersih (Net Revenue)** | ${baseActual ? fmtSignedRp(baseActual.revenue) : fmtSignedRp(result.baseRevenue)} | ${data.years.map((y) => fmtSignedRp(y.revenue)).join(' | ')} | **${fmtSignedRp(data.total5YearRevenue)}** |\n`;
  md += `| ↳ Pertumbuhan Penjualan YoY (%) | - | ${data.years.map((y) => fmtPct(y.revenueGrowthPct)).join(' | ')} | CAGR: **${fmtPct(data.cagr5YearRevenue)}** |\n`;
  md += `| ↳ (-) Harga Pokok Penjualan (HPP / COGS) | ${baseActual ? fmtExpRp(baseActual.cogs) : '-'} | ${data.years.map((y) => fmtExpRp(y.cogs)).join(' | ')} | ${fmtExpRp(data.total5YearCogs)} |\n`;
  md += `| **2. Laba Kotor (Gross Profit)** | **${baseActual ? fmtSignedRp(baseActual.grossProfit) : '-'}** | ${data.years.map((y) => `**${fmtSignedRp(y.grossProfit)}**`).join(' | ')} | **${fmtSignedRp(data.total5YearGrossProfit)}** |\n`;
  md += `| ↳ *Marjin Laba Kotor (GPM %)* | ${baseActual ? fmtPct(baseActual.grossMarginPct) : '-'} | ${data.years.map((y) => fmtPct(y.grossProfitMargin)).join(' | ')} | Avg: **${fmtPct(data.avgGrossMargin)}** |\n`;
  md += `| **3. (-) Beban Operasional (OPEX)** | **${baseActual ? fmtExpRp(baseActual.totalOpex) : '-'}** | ${data.years.map((y) => `**${fmtExpRp(y.totalOpex)}**`).join(' | ')} | **${fmtExpRp(data.total5YearOpex)}** |\n`;
  md += `| ↳ a. Beban Penjualan & Pemasaran | ${baseActual ? fmtExpRp(baseActual.sellingExpense) : '-'} | ${data.years.map((y) => fmtExpRp(y.sellingExpense)).join(' | ')} | ${fmtExpRp(data.total5YearSellingExpense)} |\n`;
  md += `| ↳ b. Beban Umum & Administrasi (G&A) | ${baseActual ? fmtExpRp(baseActual.adminExpense) : '-'} | ${data.years.map((y) => fmtExpRp(y.adminExpense)).join(' | ')} | ${fmtExpRp(data.total5YearAdminExpense)} |\n`;
  md += `| ↳ c. Beban Penyusutan & Amortisasi | ${baseActual ? fmtExpRp(baseActual.depreciationExpense) : '-'} | ${data.years.map((y) => fmtExpRp(y.depreciationExpense)).join(' | ')} | ${fmtExpRp(data.total5YearDepreciation)} |\n`;
  md += `| **4. Laba Usaha / Operasional (EBIT)** | **${baseActual ? fmtSignedRp(baseActual.operatingIncomeEBIT) : '-'}** | ${data.years.map((y) => `**${fmtSignedRp(y.operatingIncomeEBIT)}**`).join(' | ')} | **${fmtSignedRp(data.total5YearEBIT)}** |\n`;
  md += `| ↳ *EBITDA (EBIT + Penyusutan)* | ${baseActual ? fmtSignedRp(baseActual.ebitda) : '-'} | ${data.years.map((y) => fmtSignedRp(y.ebitda)).join(' | ')} | ${fmtSignedRp(data.total5YearEBITDA)} |\n`;
  md += `| **5. (+/-) Pendapatan / (Beban) Lain-lain Neto (Pos 10 SPT 8A)** | **${baseActual ? fmtSignedRp(baseActual.otherIncome) : '-'}** | ${data.years.map((y) => `**${fmtSignedRp(y.otherIncome)}**`).join(' | ')} | **${fmtSignedRp(data.total5YearOtherIncome)}** |\n`;
  if (data.total5YearInterestExpense > 0) {
    md += `| ↳ (-) Beban Bunga Pinjaman | ${baseActual ? fmtExpRp(baseActual.interestExpense) : 'Rp 0'} | ${data.years.map((y) => fmtExpRp(y.interestExpense)).join(' | ')} | ${fmtExpRp(data.total5YearInterestExpense)} |\n`;
  }
  md += `| **6. Laba Sebelum Pajak (EBT)** | **${baseActual ? fmtSignedRp(baseActual.earningsBeforeTaxEBT) : '-'}** | ${data.years.map((y) => `**${fmtSignedRp(y.earningsBeforeTaxEBT)}**`).join(' | ')} | **${fmtSignedRp(data.total5YearEBT)}** |\n`;
  md += `| ↳ (+) Koreksi Fiskal Positif | ${baseActual ? fmtSignedRp(baseActual.fiscalCorrection) : '-'} | ${data.years.map((y) => `+${fmtSignedRp(y.fiscalCorrection)}`).join(' | ')} | +${fmtSignedRp(data.total5YearFiscalCorrection)} |\n`;
  md += `| ↳ (=) Penghasilan Kena Pajak (PhKP) | ${baseActual ? fmtSignedRp(baseActual.taxableIncomePhKP) : '-'} | ${data.years.map((y) => fmtSignedRp(y.taxableIncomePhKP)).join(' | ')} | ${fmtSignedRp(data.total5YearPhKP)} |\n`;
  md += `| **7. (-) Beban Pajak Penghasilan (PPh Badan ${result.driversConfig.corporateTaxRate}%)** | **${baseActual ? fmtExpRp(baseActual.corporateTaxExpense) : '-'}** | ${data.years.map((y) => `**${fmtExpRp(y.corporateTaxExpense)}**`).join(' | ')} | **${fmtExpRp(data.total5YearTax)}** |\n`;
  md += `| **8. Laba Bersih (Net Income / EAT)** | **${baseActual ? fmtSignedRp(baseActual.netIncome) : '-'}** | ${data.years.map((y) => `**${fmtSignedRp(y.netIncome)}**`).join(' | ')} | **${fmtSignedRp(data.total5YearNetIncome)}** |\n`;

  return md;
}

/**
 * Helper untuk menyalin tabel ke format TSV / Excel
 */
export function generateProformaTSV(
  result: ProFormaIncomeStatementResult,
  activeScenario: 'Base Case' | 'Optimistis' | 'Pesimistis' = 'Base Case'
): string {
  const data =
    activeScenario === 'Base Case'
      ? result.baseCase
      : activeScenario === 'Optimistis'
        ? result.optimistic
        : result.pessimistic;

  const baseActual = result.historicalBaseline.baseYearActuals;

  const headers = [
    'Pos Laporan Laba Rugi Proforma',
    `Basis (${result.baseYear})`,
    ...data.years.map((y) => y.label),
    'Total / Rata-rata 5 Tahun',
  ];
  const rows = [
    headers.join('\t'),
    [
      '1. Penjualan Bersih (Net Revenue)',
      baseActual ? baseActual.revenue : result.baseRevenue,
      ...data.years.map((y) => y.revenue),
      data.total5YearRevenue,
    ].join('\t'),
    [
      '   Pertumbuhan Penjualan YoY (%)',
      '-',
      ...data.years.map((y) => y.revenueGrowthPct.toFixed(2) + '%'),
      data.cagr5YearRevenue.toFixed(2) + '% (CAGR)',
    ].join('\t'),
    [
      '   (-) Harga Pokok Penjualan (HPP / COGS)',
      baseActual ? -baseActual.cogs : 0,
      ...data.years.map((y) => -y.cogs),
      -data.total5YearCogs,
    ].join('\t'),
    [
      '2. Laba Kotor (Gross Profit)',
      baseActual ? baseActual.grossProfit : 0,
      ...data.years.map((y) => y.grossProfit),
      data.total5YearGrossProfit,
    ].join('\t'),
    [
      '   Marjin Laba Kotor (GPM %)',
      baseActual ? baseActual.grossMarginPct.toFixed(2) + '%' : '-',
      ...data.years.map((y) => y.grossProfitMargin.toFixed(2) + '%'),
      data.avgGrossMargin.toFixed(2) + '%',
    ].join('\t'),
    [
      '3. (-) Beban Operasional (OPEX)',
      baseActual ? -baseActual.totalOpex : 0,
      ...data.years.map((y) => -y.totalOpex),
      -data.total5YearOpex,
    ].join('\t'),
    [
      '   a. Beban Penjualan & Pemasaran',
      baseActual ? -baseActual.sellingExpense : 0,
      ...data.years.map((y) => -y.sellingExpense),
      -data.total5YearSellingExpense,
    ].join('\t'),
    [
      '   b. Beban Umum & Administrasi (G&A)',
      baseActual ? -baseActual.adminExpense : 0,
      ...data.years.map((y) => -y.adminExpense),
      -data.total5YearAdminExpense,
    ].join('\t'),
    [
      '   c. Beban Penyusutan & Amortisasi',
      baseActual ? -baseActual.depreciationExpense : 0,
      ...data.years.map((y) => -y.depreciationExpense),
      -data.total5YearDepreciation,
    ].join('\t'),
    [
      '4. Laba Usaha / Operasional (EBIT)',
      baseActual ? baseActual.operatingIncomeEBIT : 0,
      ...data.years.map((y) => y.operatingIncomeEBIT),
      data.total5YearEBIT,
    ].join('\t'),
    [
      '   EBITDA (EBIT + Penyusutan)',
      baseActual ? baseActual.ebitda : 0,
      ...data.years.map((y) => y.ebitda),
      data.total5YearEBITDA,
    ].join('\t'),
    [
      '5. (+/-) Pendapatan / (Beban) Lain-lain Neto (Pos 10 SPT 8A)',
      baseActual ? baseActual.otherIncome : 0,
      ...data.years.map((y) => y.otherIncome),
      data.total5YearOtherIncome,
    ].join('\t'),
    [
      '   (-) Beban Bunga Pinjaman',
      baseActual ? -baseActual.interestExpense : 0,
      ...data.years.map((y) => -y.interestExpense),
      -data.total5YearInterestExpense,
    ].join('\t'),
    [
      '6. Laba Sebelum Pajak (EBT)',
      baseActual ? baseActual.earningsBeforeTaxEBT : 0,
      ...data.years.map((y) => y.earningsBeforeTaxEBT),
      data.total5YearEBT,
    ].join('\t'),
    [
      '   (+) Koreksi Fiskal Positif',
      baseActual ? baseActual.fiscalCorrection : 0,
      ...data.years.map((y) => y.fiscalCorrection),
      data.total5YearFiscalCorrection,
    ].join('\t'),
    [
      '   (=) Penghasilan Kena Pajak (PhKP)',
      baseActual ? baseActual.taxableIncomePhKP : 0,
      ...data.years.map((y) => y.taxableIncomePhKP),
      data.total5YearPhKP,
    ].join('\t'),
    [
      `7. Beban Pajak Penghasilan (PPh Badan ${result.driversConfig.corporateTaxRate}%)`,
      baseActual ? -baseActual.corporateTaxExpense : 0,
      ...data.years.map((y) => -y.corporateTaxExpense),
      -data.total5YearTax,
    ].join('\t'),
    [
      '8. Laba Bersih (Net Income / EAT)',
      baseActual ? baseActual.netIncome : 0,
      ...data.years.map((y) => y.netIncome),
      data.total5YearNetIncome,
    ].join('\t'),
  ];

  return rows.join('\n');
}

/**
 * Helper menyusun teks kertas kerja Tax Audit Trail Laba Rugi Proforma
 */
export function generateProformaAuditTrailText(
  result: ProFormaIncomeStatementResult,
  companyName: string
): string {
  const { taxAuditTrail, baseYear } = result;
  const firstYear = result.baseCase.years[0]?.yearNumber ?? baseYear + 1;
  const lastYear = result.baseCase.years[4]?.yearNumber ?? baseYear + 5;

  return `CATATAN KEPATUHAN & DEFENSIBILITAS PAJAK (TAX AUDIT TRAIL)
LAPORAN LABA RUGI PROFORMA 5 TAHUN (${firstYear} s.d. ${lastYear})
ENTITAS: ${companyName}
TAHUN DASAR SPT (T-1): ${baseYear}

1. DASAR HUKUM & STANDAR REGULASI
${taxAuditTrail.dasarHukum.map((d) => '- ' + d).join('\n')}

2. JUSTIFIKASI HARGA POKOK PENJUALAN (HPP) & MARJIN LABA KOTOR (GPM)
${taxAuditTrail.justifikasiHPPdanGrossMargin}

3. DEKOMPOSISI BIAYA OPERASIONAL (OPEX) & MARJIN OPERASIONAL (EBIT MARGIN)
${taxAuditTrail.justifikasiOpexDanOperatingMargin}

4. PERLAKUAN FISKAL, PENDAPATAN LAIN-LAIN, EBT & PPH BADAN (${result.driversConfig.corporateTaxRate}%)
${taxAuditTrail.perlakuanFiskalDanPajakBadan}

5. PENGUJIAN METODE TNMM & INDIKATOR LABA (PROFIT LEVEL INDICATOR / PLI)
${taxAuditTrail.pengujianTNMMDanPLI}

6. KESIMPULAN KEPATUHAN & DEFENSIBILITAS PENILAIAN TRANSFER PRICING
${taxAuditTrail.kesimpulanKepatuhanTransferPricing}
`;
}
