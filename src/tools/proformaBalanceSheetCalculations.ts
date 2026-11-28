import { ComputedNeracaYear } from '../types/financial';
import { HistoricalYearRecord } from '../types/valuation';
import {
  ProFormaIncomeStatementResult,
  ProformaScenarioResult,
} from '../types/proformaIncome';
import {
  ProformaWorkingCapitalConfig,
  ProformaFixedAssetsConfig,
  ProformaFinancingConfig,
  ProformaBalanceSheetSavedConfig,
  ProformaBalanceSheetYear,
  ProformaBalanceSheetScenario,
  ProformaBalanceSheetTaxAuditTrail,
  ProformaBalanceSheetResult,
} from '../types/proformaBalanceSheet';

/**
 * Fallback adapter dari HistoricalYearRecord[] ke ComputedNeracaYear[]
 * apabila neracaYears 8A-6 belum terisi penuh.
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
      akumulasiPenyusutan: depr > 0 ? Math.round(depr / 0.15) : 0,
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
      labaDitahanTahunIni: 0,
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
  yearsData: ComputedNeracaYear[],
  fallbackHistoricalYears: HistoricalYearRecord[] = [],
  referenceYear?: number
): ComputedNeracaYear[] {
  const source =
    yearsData && yearsData.length > 0
      ? yearsData
      : adaptHistoricalRecordsToNeracaYears(fallbackHistoricalYears);
  const sorted = [...source].sort((a, b) => a.year - b.year);
  if (referenceYear !== undefined) {
    const filtered = sorted.filter((y) => y.year <= referenceYear);
    if (filtered.length > 0) return filtered;
  }
  return sorted;
}

/**
 * Menghitung baseline rasio efisiensi modal kerja dan struktur modal historis
 * secara ketat pada Basis T-1 (tanpa melihat data setelah T-1).
 */
export function calculateHistoricalWorkingCapitalBaselines(
  yearsData: ComputedNeracaYear[],
  fallbackHistoricalYears: HistoricalYearRecord[] = [],
  referenceYear?: number
) {
  const eligible = resolveEligibleNeracaYears(yearsData, fallbackHistoricalYears, referenceYear);
  const validYears = eligible.filter((d) => (d.penjualanBersih || 0) > 0);
  const fallbackLatestYear =
    eligible.length > 0
      ? eligible[eligible.length - 1].year
      : (referenceYear ?? new Date().getFullYear() - 1);

  if (validYears.length === 0) {
    return {
      avgDSO: 55,
      avgDIO: 50,
      avgDPO: 45,
      avgCCC: 60,
      avgCurrentRatio: 1.85,
      avgDER: 0.35,
      avgCapexPercent: 2.5,
      latestYear: fallbackLatestYear,
    };
  }

  let totalDSO = 0;
  let totalDIO = 0;
  let totalDPO = 0;
  let totalCR = 0;
  let totalDER = 0;
  let count = 0;

  for (const yr of validYears) {
    const sales = yr.penjualanBersih || 0;
    const cogs = yr.hpp || sales - (yr.labaKotor || 0);
    const ar = (yr.piutangUsahaPihakKetiga || 0) + (yr.piutangUsahaPihakIstimewa || 0);
    const inv = yr.persediaan || 0;
    const ap = (yr.hutangUsahaPihakKetiga || 0) + (yr.hutangUsahaPihakIstimewa || 0);

    const dso = sales > 0 ? (ar / sales) * 365 : 55;
    const dio = cogs > 0 ? (inv / cogs) * 365 : 50;
    const dpo = cogs > 0 ? (ap / cogs) * 365 : 45;

    totalDSO += dso;
    totalDIO += dio;
    totalDPO += dpo;

    if (yr.totalHutangLancar > 0) {
      totalCR += yr.totalAktivaLancar / yr.totalHutangLancar;
    }
    if (yr.totalEkuitas > 0) {
      totalDER += yr.totalKewajiban / yr.totalEkuitas;
    }

    count++;
  }

  const n = count > 0 ? count : 1;
  const avgDSO = Math.round(totalDSO / n);
  const avgDIO = Math.round(totalDIO / n);
  const avgDPO = Math.round(totalDPO / n);
  const avgCCC = avgDSO + avgDIO - avgDPO;
  const avgCurrentRatio = Number((totalCR / n).toFixed(2));
  const avgDER = Number((totalDER / n).toFixed(2));

  const latest = validYears[validYears.length - 1];

  return {
    avgDSO: avgDSO > 0 ? avgDSO : 55,
    avgDIO: avgDIO > 0 ? avgDIO : 50,
    avgDPO: avgDPO > 0 ? avgDPO : 45,
    avgCCC,
    avgCurrentRatio: avgCurrentRatio > 0 ? avgCurrentRatio : 1.85,
    avgDER: avgDER > 0 ? avgDER : 0.35,
    avgCapexPercent: 2.5,
    latestYear: latest.year,
  };
}

/**
 * Menyusun nilai konfigurasi default untuk Proforma Neraca & Modal Kerja
 */
export function getDefaultBalanceSheetConfigs(
  baselines: ReturnType<typeof calculateHistoricalWorkingCapitalBaselines>,
  incomeResult?: ProFormaIncomeStatementResult
): ProformaBalanceSheetSavedConfig {
  return {
    workingCapitalConfig: {
      dsoDays: baselines.avgDSO || 55,
      dioDays: baselines.avgDIO || 50,
      dpoDays: baselines.avgDPO || 45,
      otherCurrentAssetsPercentOfSales: 1.8, // Uang muka & beban dibayar di muka
      otherCurrentLiabilitiesPercentOfSales: 2.2, // Biaya akrual & utang pajak lancar
    },
    fixedAssetsConfig: {
      capexPercentOfSales: incomeResult?.driversConfig.capexPercentOfSales ?? 2.5,
      depreciationOnNewCapexPercent:
        incomeResult?.driversConfig.depreciationOnNewCapexPercent ?? 12.5,
      annualDepreciationBase: incomeResult?.driversConfig.annualDepreciationNominal ?? 0,
      otherNonCurrentAssetsGrowthPct: 1.0,
    },
    financingConfig: {
      dividendPayoutRatio: 25.0, // 25% pembagian dividen dari laba bersih
      longTermDebtRepaymentRate: 15.0, // 15% pokok pinjaman dilunasi per tahun
      newDebtBorrowingPercentOfCapex: 20.0, // 20% capex didanai utang baru
      shortTermBankDebtPercentOfSales: 2.5, // 2.5% fasilitas kredit modal kerja perbankan
      paidInCapitalAddition: 0,
    },
    useNwcSafetyGuard: true,
    activeScenario: 'Base Case',
  };
}

/**
 * Membuat base year data (Basis T-1) dari tahun historis terakhir Lampiran 8A
 */
function createBaseYearNeraca(
  latestYearData?: ComputedNeracaYear,
  fallbackBaseYear?: number
): ProformaBalanceSheetYear {
  const yr = latestYearData?.year ?? fallbackBaseYear ?? new Date().getFullYear() - 1;
  const sales = latestYearData?.penjualanBersih || 0;
  const cogs = latestYearData?.hpp || (sales > 0 ? Math.round(sales * 0.515) : 0);
  const netIncome =
    latestYearData?.labaBersih ||
    latestYearData?.labaDitahanTahunIni ||
    (sales > 0 ? Math.round(sales * 0.25) : 0);
  const depr =
    (latestYearData?.akumulasiPenyusutan || 0) > 0
      ? Math.round((latestYearData?.akumulasiPenyusutan || 0) * 0.15)
      : 0;
  const capex = Math.round(sales * 0.025);

  const kas = latestYearData?.kasDanSetaraKas || 0;
  const piutang =
    (latestYearData?.piutangUsahaPihakKetiga || 0) +
    (latestYearData?.piutangUsahaPihakIstimewa || 0);
  const persediaan = latestYearData?.persediaan || 0;
  const totalAktivaLancar =
    latestYearData?.totalAktivaLancar ?? kas + piutang + persediaan;
  // Pertahankan nilai signed (tanpa clamp 0) agar contra account spt penyisihan piutang tetap terekonsiliasi persis
  const aktivaLancarLain = totalAktivaLancar - kas - piutang - persediaan;

  const tanahBangunan = latestYearData?.tanahDanBangunan || 0;
  const aktivaTetapLain = latestYearData?.aktivaTetapLainnya || 0;
  const asetTetapBruto = tanahBangunan + aktivaTetapLain;
  const akumulasiPenyusutan = Math.abs(latestYearData?.akumulasiPenyusutan || 0);
  const asetTetapBersih =
    latestYearData?.totalAktivaTetapBersih ?? asetTetapBruto - akumulasiPenyusutan;
  const totalAktivaTidakLancar =
    latestYearData?.totalAktivaTidakLancar ?? asetTetapBersih;
  const aktivaTidakLancarLain = totalAktivaTidakLancar - asetTetapBersih;

  const hutangUsaha =
    (latestYearData?.hutangUsahaPihakKetiga || 0) +
    (latestYearData?.hutangUsahaPihakIstimewa || 0);
  const hutangBankShort =
    (latestYearData?.hutangBank || 0) +
    (latestYearData?.bagianHutangJangkaPanjangJatuhTempo || 0);
  const totalHutangLancar =
    latestYearData?.totalHutangLancar ?? hutangUsaha + hutangBankShort;
  const kewajibanLancarLain = totalHutangLancar - hutangUsaha - hutangBankShort;

  const hutangBankLong = latestYearData?.hutangBankJangkaPanjang || 0;
  const totalKewajibanTidakLancar =
    latestYearData?.totalKewajibanTidakLancar ?? hutangBankLong;
  const kewajibanTidakLancarLain = totalKewajibanTidakLancar - hutangBankLong;

  const totalKewajiban =
    latestYearData?.totalKewajiban ?? totalHutangLancar + totalKewajibanTidakLancar;
  const modalSaham = latestYearData?.modalSaham || 0;
  const saldoLaba =
    (latestYearData?.labaDitahanTahunSebelumnya || 0) +
    (latestYearData?.labaDitahanTahunIni || 0);
  const totalEkuitas =
    latestYearData?.totalEkuitas ??
    modalSaham +
      saldoLaba +
      (latestYearData?.agioSaham || 0) +
      (latestYearData?.ekuitasLainLain || 0);
  // Pertahankan nilai signed (bisa negatif, mis. dividen interim/ekuitas lain-lain negatif di 8A-6)
  // agar modalSaham + saldoLaba + ekuitasLain === totalEkuitas secara eksak dari T-1 ke T s.d. T+4
  const ekuitasLain = totalEkuitas - modalSaham - saldoLaba;

  const totalAktiva =
    latestYearData?.totalAktiva ?? totalAktivaLancar + totalAktivaTidakLancar;
  const totalKewajibanDanEkuitas =
    latestYearData?.totalKewajibanDanEkuitas ?? totalKewajiban + totalEkuitas;
  const selisih = Math.abs(totalAktiva - totalKewajibanDanEkuitas);

  const dso = sales > 0 ? (piutang / sales) * 365 : 55;
  const dio = cogs > 0 ? (persediaan / cogs) * 365 : 50;
  const dpo = cogs > 0 ? (hutangUsaha / cogs) * 365 : 45;
  const nwc = totalAktivaLancar - totalHutangLancar;
  const nwcOperational =
    piutang + persediaan + aktivaLancarLain - (hutangUsaha + kewajibanLancarLain);

  const cr = totalHutangLancar > 0 ? totalAktivaLancar / totalHutangLancar : 2.0;
  const qr = totalHutangLancar > 0 ? (totalAktivaLancar - persediaan) / totalHutangLancar : 1.5;
  const cashR = totalHutangLancar > 0 ? kas / totalHutangLancar : 0.4;
  const der = totalEkuitas > 0 ? totalKewajiban / totalEkuitas : 0.3;
  const dar = totalAktiva > 0 ? (totalKewajiban / totalAktiva) * 100 : 25;
  const roa = totalAktiva > 0 ? (netIncome / totalAktiva) * 100 : 20;
  const roe = totalEkuitas > 0 ? (netIncome / totalEkuitas) * 100 : 25;

  return {
    yearIndex: 0,
    yearNumber: yr,
    label: `Basis T-1 (${yr})`,
    revenue: sales,
    cogs,
    netIncome,
    depreciation: depr,
    capex,
    kasDanSetaraKas: kas,
    piutangUsaha: piutang,
    persediaan,
    aktivaLancarLainnya: aktivaLancarLain,
    totalAktivaLancar,
    asetTetapBruto,
    akumulasiPenyusutan,
    asetTetapBersih,
    aktivaTidakLancarLainnya: aktivaTidakLancarLain,
    totalAktivaTidakLancar,
    totalAktiva,
    hutangUsaha,
    hutangBankJangkaPendek: hutangBankShort,
    kewajibanLancarLainnya: kewajibanLancarLain,
    totalKewajibanLancar: totalHutangLancar,
    hutangBankJangkaPanjang: hutangBankLong,
    kewajibanTidakLancarLainnya: kewajibanTidakLancarLain,
    totalKewajibanTidakLancar,
    totalKewajiban,
    modalSaham,
    saldoLaba,
    dividenTahunIni: 0,
    ekuitasLainLain: ekuitasLain,
    totalEkuitas,
    totalKewajibanDanEkuitas,
    selisihNeraca: selisih,
    neracaSeimbang: selisih < 100,
    nwc,
    nwcOperational,
    deltaNWC: 0,
    dso: Number(dso.toFixed(1)),
    dio: Number(dio.toFixed(1)),
    dpo: Number(dpo.toFixed(1)),
    cashConversionCycle: Number((dso + dio - dpo).toFixed(1)),
    operatingCashFlow: 0,
    investingCashFlow: 0,
    financingCashFlow: 0,
    netCashChange: 0,
    currentRatio: Number(cr.toFixed(2)),
    quickRatio: Number(qr.toFixed(2)),
    cashRatio: Number(cashR.toFixed(2)),
    debtToEquityRatio: Number(der.toFixed(2)),
    derTaxThreshold: 4.0,
    isDerCompliant: der <= 4.0,
    debtToAssetRatio: Number(dar.toFixed(2)),
    returnOnAssets: Number(roa.toFixed(2)),
    returnOnEquity: Number(roe.toFixed(2)),
  };
}

/**
 * Menghitung satu skenario Proforma Neraca 5 tahun ke depan (Tahun T s.d. T+4)
 * menggunakan rumus persis dari proformaBalanceSheetCalculations.ts.
 */
function calculateScenarioBalanceSheet(
  scenarioIncome: ProformaScenarioResult,
  baseYearData: ProformaBalanceSheetYear,
  wcConfig: ProformaWorkingCapitalConfig,
  faConfig: ProformaFixedAssetsConfig,
  finConfig: ProformaFinancingConfig,
  useNwcSafetyGuard: boolean = true
): ProformaBalanceSheetScenario {
  const projectedYears: ProformaBalanceSheetYear[] = [];
  let prevYear = baseYearData;

  for (let i = 0; i < scenarioIncome.years.length; i++) {
    const yrIncome = scenarioIncome.years[i];
    const revenue = yrIncome.revenue;
    const cogs = yrIncome.cogs;
    const netIncome = yrIncome.netIncome;
    const depr = yrIncome.depreciationExpense;
    const capex = Math.round(revenue * (faConfig.capexPercentOfSales / 100));

    // 1. Akun Modal Kerja Operasional Lancar Standar (Formulaik)
    const formulaicPiutang = Math.round((wcConfig.dsoDays / 365) * revenue);
    const formulaicPersediaan = Math.round((wcConfig.dioDays / 365) * cogs);
    const formulaicAktivaLancarLainnya = Math.round(
      revenue * (wcConfig.otherCurrentAssetsPercentOfSales / 100)
    );

    // 2. Akun Liabilitas Operasional Lancar Standar (Formulaik)
    const formulaicHutangUsaha = Math.round((wcConfig.dpoDays / 365) * cogs);
    const formulaicKewajibanLancarLainnya = Math.round(
      revenue * (wcConfig.otherCurrentLiabilitiesPercentOfSales / 100)
    );
    const hutangBankJangkaPendek = Math.round(
      revenue * (finConfig.shortTermBankDebtPercentOfSales / 100)
    );

    // NWC Operasional Formulaik (Sebelum Penyesuaian)
    const formulaicOperatingAssets =
      formulaicPiutang + formulaicPersediaan + formulaicAktivaLancarLainnya;
    const formulaicOperatingLiab = formulaicHutangUsaha + formulaicKewajibanLancarLainnya;
    const formulaicNwc = formulaicOperatingAssets - formulaicOperatingLiab;

    // Selisih mentah jika menggunakan formula standar
    const rawDeltaNWC = formulaicNwc - prevYear.nwcOperational;

    // Parameter Evaluasi Kewajaran & Penanganan NWC Negatif di Basis T-1
    const ebit = yrIncome.operatingIncomeEBIT;
    const isFirstYear = i === 0;
    const deltaRevenue = Math.max(0, revenue - prevYear.revenue);

    // Rasio target NWC terhadap pendapatan (NWC / Sales) dibatasi rentang rasional (3% - 25%)
    const targetNwcToSalesRatio =
      revenue > 0 ? Math.max(0.03, Math.min(0.25, formulaicNwc / revenue)) : 0.05;

    // Pendekatan Incremental: Kebutuhan modal kerja tambahan hanya untuk mendukung kenaikan omzet baru
    const incrementalDeltaNWC = Math.round(deltaRevenue * targetNwcToSalesRatio);

    // Guardrail batas aman terhadap EBIT (maksimal 50% EBIT)
    const ebitCeiling = ebit > 0 ? Math.round(ebit * 0.5) : null;

    let deltaNWC: number;
    let deltaNWCMethod: 'standard' | 'incremental' | 'guardrail' = 'standard';
    let isNwcSpikeWarning = false;
    let nwcWarningMessage = '';

    if (useNwcSafetyGuard) {
      if (isFirstYear && prevYear.nwcOperational <= 0) {
        // 1. Penanganan NWC Negatif/Nihil di Basis T-1: Gunakan pendekatan incremental
        deltaNWC = incrementalDeltaNWC > 0 ? incrementalDeltaNWC : Math.round(revenue * 0.015);
        deltaNWCMethod = 'incremental';
        isNwcSpikeWarning = true;
        nwcWarningMessage =
          'NWC Basis T-1 bernilai non-positif. Pendekatan incremental (ΔRevenue × Rasio NWC) diaktifkan agar transisi tidak menciptakan lonjakan kas keluar semu di tahun pertama proyeksi.';
      } else if (ebitCeiling !== null && rawDeltaNWC > ebitCeiling) {
        // 2. Sanity Check / Guardrail jika lonjakan Delta NWC melebihi 50% EBIT
        deltaNWC = Math.max(incrementalDeltaNWC, ebitCeiling);
        deltaNWCMethod = 'guardrail';
        isNwcSpikeWarning = true;
        nwcWarningMessage =
          'Perubahan NWC mentah melebihi batas 50% EBIT. Batas pengaman (guardrail) membatasi kebutuhan kas NWC untuk menjaga kewajaran arus kas operasional.';
      } else {
        // 3. Normal formulaic delta
        deltaNWC = rawDeltaNWC;
        deltaNWCMethod = 'standard';
      }
    } else {
      // MODE STANDAR KONVENSIONAL: Selisih mutlak absolut langsung (NWCt - NWCt-1) tanpa batasan cap/floor
      deltaNWC = rawDeltaNWC;
      deltaNWCMethod = 'standard';
      isNwcSpikeWarning = false;
      nwcWarningMessage =
        'Mode Standar Konvensional: Perubahan NWC dihitung langsung dari selisih mutlak absolut (NWCt - NWCt-1).';
    }

    // Tetapkan nilai aset operasional sesuai proyeksi aktivitas usaha
    const piutangUsaha = formulaicPiutang;
    const persediaan = formulaicPersediaan;
    const aktivaLancarLainnya = formulaicAktivaLancarLainnya;
    const hutangUsaha = formulaicHutangUsaha;

    // NWC Operasional target tahun berjalan terakumulasi secara bertahap
    const targetNwcOperational = prevYear.nwcOperational + deltaNWC;

    // Jaga identitas neraca: nwcOperational = (piutang + persediaan + aktivaLain) - (hutangUsaha + kewajibanLancarLain)
    const requiredOperatingLiab =
      piutangUsaha + persediaan + aktivaLancarLainnya - targetNwcOperational;
    const kewajibanLancarLainnya = Math.max(0, requiredOperatingLiab - hutangUsaha);

    // Hitung NWC Operasional & ΔNWC aktual pasca floor kewajibanLancarLainnya agar OCF dan Neraca selalu 100% sinkron
    const nwcOperational =
      piutangUsaha + persediaan + aktivaLancarLainnya - (hutangUsaha + kewajibanLancarLainnya);
    const actualDeltaNWC = nwcOperational - prevYear.nwcOperational;
    const actualNwcToEbitRatio =
      ebit > 0 ? Number(((actualDeltaNWC / ebit) * 100).toFixed(1)) : 0;

    // 3. Aset Tetap & Non-Current Assets Roll-forward
    const asetTetapBruto = prevYear.asetTetapBruto + capex;
    const asetTetapBersih = Math.max(0, prevYear.asetTetapBersih + capex - depr);
    // Pastikan penyusutan pada akumulasi & OCF persis sama dengan perubahan Net PP&E bila aset tetap menyentuh 0
    const effectiveDeprOnBalanceSheet = prevYear.asetTetapBersih + capex - asetTetapBersih;
    const akumulasiPenyusutan = prevYear.akumulasiPenyusutan + effectiveDeprOnBalanceSheet;
    const aktivaTidakLancarLainnya = Math.round(
      prevYear.aktivaTidakLancarLainnya * (1 + faConfig.otherNonCurrentAssetsGrowthPct / 100)
    );
    const totalAktivaTidakLancar = asetTetapBersih + aktivaTidakLancarLainnya;

    // 4. Hutang Jangka Panjang & Liabilitas Tidak Lancar Roll-forward
    const debtRepayment = Math.round(
      prevYear.hutangBankJangkaPanjang * (finConfig.longTermDebtRepaymentRate / 100)
    );
    const newDebtBorrowing = Math.round(
      capex * (finConfig.newDebtBorrowingPercentOfCapex / 100)
    );
    const hutangBankJangkaPanjang = Math.max(
      0,
      prevYear.hutangBankJangkaPanjang - debtRepayment + newDebtBorrowing
    );
    const kewajibanTidakLancarLainnya = prevYear.kewajibanTidakLancarLainnya;
    const totalKewajibanTidakLancar = hutangBankJangkaPanjang + kewajibanTidakLancarLainnya;

    // 5. Ekuitas Roll-forward (Retained Earnings & Modal Saham)
    const dividenTahunIni =
      netIncome > 0 ? Math.round(netIncome * (finConfig.dividendPayoutRatio / 100)) : 0;
    const saldoLaba = prevYear.saldoLaba + netIncome - dividenTahunIni;
    const modalSaham = prevYear.modalSaham + finConfig.paidInCapitalAddition;
    const ekuitasLainLain = prevYear.ekuitasLainLain;
    const totalEkuitas = modalSaham + saldoLaba + ekuitasLainLain;

    // 6. Arus Kas & Saldo Kas sebagai Penyeimbang Neraca Sempurna (Cash Plug / 3-Statement Balance)
    // OCF = Net Income + Effective Depr - Actual Delta NWC Operasional
    const operatingCashFlow = netIncome + effectiveDeprOnBalanceSheet - actualDeltaNWC;
    // ICF = - Capex - Delta Other Non-Current Assets
    const deltaOtherNCA = aktivaTidakLancarLainnya - prevYear.aktivaTidakLancarLainnya;
    const investingCashFlow = -capex - deltaOtherNCA;
    // FCF = - Dividen + Delta Short Debt + Delta Long Debt + Paid-in Capital
    const deltaShortDebtBase = hutangBankJangkaPendek - prevYear.hutangBankJangkaPendek;
    const deltaLongDebt = hutangBankJangkaPanjang - prevYear.hutangBankJangkaPanjang;
    const baseFinancingCashFlow =
      -dividenTahunIni + deltaShortDebtBase + deltaLongDebt + finConfig.paidInCapitalAddition;
    const rawNetCashChange = operatingCashFlow + investingCashFlow + baseFinancingCashFlow;
    const rawEndingCash = prevYear.kasDanSetaraKas + rawNetCashChange;

    // Bila kas proyeksi negatif (mis. DPR & CapEx ekstrem), defisit kas otomatis ditutupi
    // fasilitas cerukan/revolver jangka pendek agar kas >= 0 dan A ≡ L + E tetap Rp 0.
    const cashDeficitRevolver = rawEndingCash < 0 ? -rawEndingCash : 0;
    const kasDanSetaraKas = rawEndingCash < 0 ? 0 : rawEndingCash;
    const finalHutangBankJangkaPendek = hutangBankJangkaPendek + cashDeficitRevolver;
    const totalKewajibanLancar =
      hutangUsaha + finalHutangBankJangkaPendek + kewajibanLancarLainnya;
    const totalKewajiban = totalKewajibanLancar + totalKewajibanTidakLancar;
    const totalKewajibanDanEkuitas = totalKewajiban + totalEkuitas;
    const financingCashFlow = baseFinancingCashFlow + cashDeficitRevolver;
    const netCashChange = operatingCashFlow + investingCashFlow + financingCashFlow;

    // Total Aktiva Lancar & Total Aktiva
    const totalAktivaLancar =
      kasDanSetaraKas + piutangUsaha + persediaan + aktivaLancarLainnya;
    const totalAktiva = totalAktivaLancar + totalAktivaTidakLancar;

    // Verifikasi Selisih Matematika
    const selisihNeraca = Math.abs(totalAktiva - totalKewajibanDanEkuitas);
    const neracaSeimbang = selisihNeraca < 100; // Toleransi pembulatan integer < 100 Rupiah

    // Total NWC (Akuntansi: Aktiva Lancar - Kewajiban Lancar)
    const nwc = totalAktivaLancar - totalKewajibanLancar;

    // Rasio Keuangan
    const dso = wcConfig.dsoDays;
    const dio = wcConfig.dioDays;
    const dpo = wcConfig.dpoDays;
    const ccc = dso + dio - dpo;

    const currentRatio =
      totalKewajibanLancar > 0
        ? Number((totalAktivaLancar / totalKewajibanLancar).toFixed(2))
        : 0;
    const quickRatio =
      totalKewajibanLancar > 0
        ? Number(((totalAktivaLancar - persediaan) / totalKewajibanLancar).toFixed(2))
        : 0;
    const cashRatio =
      totalKewajibanLancar > 0
        ? Number((kasDanSetaraKas / totalKewajibanLancar).toFixed(2))
        : 0;
    const der =
      totalEkuitas > 0 ? Number((totalKewajiban / totalEkuitas).toFixed(2)) : 0;
    const dar =
      totalAktiva > 0 ? Number(((totalKewajiban / totalAktiva) * 100).toFixed(2)) : 0;
    const roa =
      totalAktiva > 0 ? Number(((netIncome / totalAktiva) * 100).toFixed(2)) : 0;
    const roe =
      totalEkuitas > 0 ? Number(((netIncome / totalEkuitas) * 100).toFixed(2)) : 0;

    const yearData: ProformaBalanceSheetYear = {
      yearIndex: yrIncome.yearIndex,
      yearNumber: yrIncome.yearNumber,
      label: yrIncome.label,
      revenue,
      cogs,
      netIncome,
      depreciation: depr,
      capex,
      kasDanSetaraKas,
      piutangUsaha,
      persediaan,
      aktivaLancarLainnya,
      totalAktivaLancar,
      asetTetapBruto,
      akumulasiPenyusutan,
      asetTetapBersih,
      aktivaTidakLancarLainnya,
      totalAktivaTidakLancar,
      totalAktiva,
      hutangUsaha,
      hutangBankJangkaPendek: finalHutangBankJangkaPendek,
      kewajibanLancarLainnya,
      totalKewajibanLancar,
      hutangBankJangkaPanjang,
      kewajibanTidakLancarLainnya,
      totalKewajibanTidakLancar,
      totalKewajiban,
      modalSaham,
      saldoLaba,
      dividenTahunIni,
      ekuitasLainLain,
      totalEkuitas,
      totalKewajibanDanEkuitas,
      selisihNeraca,
      neracaSeimbang,
      nwc,
      nwcOperational,
      deltaNWC: actualDeltaNWC,
      deltaNWCMethod,
      isNwcSpikeWarning,
      nwcToEbitRatio: actualNwcToEbitRatio,
      nwcWarningMessage,
      dso,
      dio,
      dpo,
      cashConversionCycle: ccc,
      operatingCashFlow,
      investingCashFlow,
      financingCashFlow,
      netCashChange,
      currentRatio,
      quickRatio,
      cashRatio,
      debtToEquityRatio: der,
      derTaxThreshold: 4.0,
      isDerCompliant: der <= 4.0,
      debtToAssetRatio: dar,
      returnOnAssets: roa,
      returnOnEquity: roe,
    };

    projectedYears.push(yearData);
    prevYear = yearData;
  }

  // Ringkasan metrik skenario
  const avgDSO = wcConfig.dsoDays;
  const avgDIO = wcConfig.dioDays;
  const avgDPO = wcConfig.dpoDays;
  const avgCCC = avgDSO + avgDIO - avgDPO;

  const t0Assets = baseYearData.totalAktiva;
  const t5Assets = projectedYears[projectedYears.length - 1]?.totalAktiva ?? t0Assets;
  const cagrTotalAktiva =
    t0Assets > 0 && projectedYears.length > 0
      ? Number(((Math.pow(t5Assets / t0Assets, 1 / projectedYears.length) - 1) * 100).toFixed(2))
      : 0;

  const t0Equity = baseYearData.totalEkuitas;
  const t5Equity = projectedYears[projectedYears.length - 1]?.totalEkuitas ?? t0Equity;
  const cagrTotalEkuitas =
    t0Equity > 0 && t5Equity > 0 && projectedYears.length > 0
      ? Number(((Math.pow(t5Equity / t0Equity, 1 / projectedYears.length) - 1) * 100).toFixed(2))
      : 0;

  const maxDER =
    projectedYears.length > 0
      ? Math.max(...projectedYears.map((y) => y.debtToEquityRatio))
      : baseYearData.debtToEquityRatio;
  const minCurrentRatio =
    projectedYears.length > 0
      ? Math.min(...projectedYears.map((y) => y.currentRatio))
      : baseYearData.currentRatio;

  return {
    scenarioName: scenarioIncome.scenarioName,
    years: projectedYears,
    baseYearData,
    avgDSO,
    avgDIO,
    avgDPO,
    avgCCC,
    cagrTotalAktiva,
    cagrTotalEkuitas,
    maxDER,
    minCurrentRatio,
  };
}

/**
 * Menyusun Catatan Kepatuhan Pajak & Defensibilitas (Tax Audit Trail)
 */
export function generateBalanceSheetTaxAuditTrail(
  baseCaseScenario: ProformaBalanceSheetScenario,
  companyName: string
): ProformaBalanceSheetTaxAuditTrail {
  const maxDer = baseCaseScenario.maxDER;
  const minCR = baseCaseScenario.minCurrentRatio;
  const avgCCC = baseCaseScenario.avgCCC;
  const allBalanced = [baseCaseScenario.baseYearData, ...baseCaseScenario.years].every(
    (y) => y.neracaSeimbang
  );
  const maxDiscrepancy = Math.max(
    ...[baseCaseScenario.baseYearData, ...baseCaseScenario.years].map((y) => y.selisihNeraca)
  );

  const pmk169DERAnalysis = `Sesuai Peraturan Menteri Keuangan Republik Indonesia Nomor 169/PMK.010/2015 tentang Penentuan Besarnya Perbandingan Antara Utang dan Modal Perusahaan untuk Keperluan Penghitungan Pajak Penghasilan, rasio utang terhadap modal (Debt-to-Equity Ratio / DER) maksimum yang diperkenankan agar seluruh beban bunga pinjaman dapat dikurangkan secara fiskal (deductible) adalah 4 : 1 (4,00x). Dalam proyeksi 5 tahun ke depan untuk ${companyName}, rasio DER tertinggi tercatat sebesar ${maxDer.toFixed(2)}x${
    maxDer <= 4.0
      ? ', yang berada di bawah ambang batas maksimum fiskal 4,00x sehingga beban bunga pinjaman tetap dapat dibiayakan secara fiskal.'
      : ', yang melampaui ambang batas maksimum fiskal 4,00x sehingga penilai perlu mengevaluasi potensi koreksi fiskal positif atas beban bunga pinjaman.'
  }`;

  const pmk172WorkingCapitalAudit = `Berdasarkan PMK Nomor 172 Tahun 2023 tentang Penerapan Prinsip Kewajaran dan Kelaziman Usaha (PKKU / Arm's Length Principle), pengujian atas transaksi intra-grup dan modal kerja mensyaratkan perputaran piutang (DSO ${baseCaseScenario.avgDSO} hari), perputaran persediaan (DIO ${baseCaseScenario.avgDIO} hari), dan perputaran utang usaha (DPO ${baseCaseScenario.avgDPO} hari) berada pada rentang kewajaran komersial industri sejenis. Siklus Konversi Kas (CCC) rata-rata ${avgCCC} hari mencerminkan efisiensi perputaran modal kerja sebagai basis proyeksi ΔNWC menuju arus kas bebas (FCFF) Tahap 4.`;

  const spi330ConsistencyValidation = `Merujuk Standar Penilaian Indonesia (SPI 330 - Penilaian Bisnis & PMK 79/2023), neraca proforma disusun dengan pendekatan integrasi penuh 3-laporan keuangan (Integrated Three-Statement Model) bertitik tolak dari realisasi Lampiran 8A Basis T-1 (${baseCaseScenario.baseYearData.yearNumber}). Penambahan aset tetap bersih (Net PP&E) berkorelasi dengan belanja modal (CapEx) dan beban penyusutan di Laporan Laba Rugi, sedangkan Saldo Laba terhubung secara matematis dengan Laba Bersih (EAT) dikurangi dividen terencana (${
    allBalanced
      ? 'seluruh tahun proyeksi 100% seimbang, Δ = Rp 0'
      : `terdapat selisih neraca maks. Rp ${Math.round(maxDiscrepancy).toLocaleString('id-ID')} yang perlu ditinjau`
  }).`;

  const liquiditySolvencyConclusion = `Tingkat likuiditas jangka pendek proyeksi menunjukkan Current Ratio minimum sebesar ${minCR.toFixed(2)}x (${
    minCR >= 1.5
      ? 'memadai di atas ambang kewajaran 1,50x'
      : 'perlu perhatian karena berada di bawah ambang konservatif 1,50x'
  }) dengan proyeksi DER maksimum ${maxDer.toFixed(2)}x. Struktur modal dan pergerakan NWC/CapEx siap diteruskan untuk estimasi FCFF dan valuasi DCF pada Tahap 4.`;

  const checklistItems = [
    {
      title: 'Batas Maksimum DER (PMK 169/PMK.010/2015)',
      regulation: 'Pasal 1 & 2 PMK 169/2015',
      status: maxDer <= 4.0 ? ('compliant' as const) : ('warning' as const),
      metricValue: `${maxDer.toFixed(2)}x`,
      ruleThreshold: 'Maksimal 4,00x (4 : 1)',
      auditNote:
        maxDer <= 4.0
          ? 'Memenuhi syarat penuh. Beban bunga pinjaman dapat dibiayakan secara fiskal tanpa koreksi DER.'
          : 'Peringatan: Potensi koreksi fiskal atas biaya bunga pinjaman di atas rasio 4:1.',
    },
    {
      title: "Kewajaran Perputaran Piutang (DSO) & Arm's Length",
      regulation: 'PMK 172/2023 Bab III PKKU',
      status: baseCaseScenario.avgDSO <= 90 ? ('compliant' as const) : ('warning' as const),
      metricValue: `${baseCaseScenario.avgDSO} Hari`,
      ruleThreshold: '30 - 90 Hari (Rentang Wajar Industri)',
      auditNote:
        baseCaseScenario.avgDSO <= 90
          ? 'Perputaran piutang wajar secara komersial, memitigasi risiko penundaan penerimaan afiliasi.'
          : 'DSO melebihi 90 hari; konfirmasi umur piutang dan kemungkinan piutang afiliasi.',
    },
    {
      title: 'Kewajaran Perputaran Persediaan (DIO)',
      regulation: 'PMK 172/2023 & UU PPh Pasal 10',
      status: baseCaseScenario.avgDIO <= 90 ? ('compliant' as const) : ('warning' as const),
      metricValue: `${baseCaseScenario.avgDIO} Hari`,
      ruleThreshold: '15 - 90 Hari',
      auditNote:
        'Tingkat persediaan konsisten dengan volume penjualan dan HPP, meminimalkan risiko penimbunan stok.',
    },
    {
      title: 'Integritas & Keseimbangan Neraca (Discrepancy Check)',
      regulation: 'SPI 330 & Standar Akuntansi Keuangan (SAK)',
      status: allBalanced ? ('compliant' as const) : ('warning' as const),
      metricValue: allBalanced ? 'Rp 0 (Δ = 0)' : `Δ Rp ${Math.round(maxDiscrepancy).toLocaleString('id-ID')}`,
      ruleThreshold: 'Total Aktiva ≡ Total Pasiva',
      auditNote: allBalanced
        ? 'Neraca proforma 100% seimbang matematis antara Total Aktiva dan Total Kewajiban & Ekuitas.'
        : 'Terdapat selisih keseimbangan (misal akibat saldo kas terpotong di Rp 0 atau basis T-1 tidak seimbang). Tinjau asumsi DPR/CapEx/utang.',
    },
    {
      title: 'Solvabilitas & Going Concern Likuiditas',
      regulation: 'SPI 103 & KEPI Standar Penilaian',
      status: minCR >= 1.5 ? ('compliant' as const) : ('warning' as const),
      metricValue: `${minCR.toFixed(2)}x`,
      ruleThreshold: 'Current Ratio ≥ 1,50x',
      auditNote:
        minCR >= 1.5
          ? 'Kapasitas kas dan aset lancar sangat memadai untuk menutupi seluruh kewajiban jangka pendek.'
          : 'Current Ratio proyeksi di bawah 1,50x; periksa kewajiban lancar atau kebijakan dividen.',
    },
  ];

  return {
    dasarHukum: [
      'PMK No. 79 Tahun 2023 (Tata Cara Penilaian untuk Tujuan Perpajakan)',
      'PMK No. 169/PMK.010/2015 (Batas Debt-to-Equity Ratio 4:1 untuk PPh Badan)',
      'PMK No. 172 Tahun 2023 (Penerapan Prinsip Kewajaran dan Kelaziman Usaha / TP Rules)',
      'Undang-Undang PPh No. 7 Tahun 1983 stdtd UU HPP No. 7 Tahun 2021',
      'Standar Penilaian Indonesia (SPI 330 - Penilaian Bisnis & KPUP)',
    ],
    pmk169DERAnalysis,
    pmk172WorkingCapitalAudit,
    spi330ConsistencyValidation,
    liquiditySolvencyConclusion,
    checklistItems,
  };
}

/**
 * Fungsi Utama: Menghitung hasil Proforma Neraca & Modal Kerja lengkap (Basis T-1 → T s.d. T+4)
 */
export function calculateProformaBalanceSheet(params: {
  yearsData: ComputedNeracaYear[];
  fallbackHistoricalYears?: HistoricalYearRecord[];
  referenceYear?: number;
  incomeResult: ProFormaIncomeStatementResult;
  savedConfig?: Partial<ProformaBalanceSheetSavedConfig>;
  companyName?: string;
}): ProformaBalanceSheetResult {
  const {
    yearsData,
    fallbackHistoricalYears = [],
    referenceYear,
    incomeResult,
    savedConfig,
    companyName = 'Wajib Pajak',
  } = params;

  const eligible = resolveEligibleNeracaYears(yearsData, fallbackHistoricalYears, referenceYear);
  const baselines = calculateHistoricalWorkingCapitalBaselines(
    yearsData,
    fallbackHistoricalYears,
    referenceYear
  );
  const defaults = getDefaultBalanceSheetConfigs(baselines, incomeResult);

  const workingCapitalConfig: ProformaWorkingCapitalConfig = {
    ...defaults.workingCapitalConfig,
    ...(savedConfig?.workingCapitalConfig ?? {}),
  };
  const fixedAssetsConfig: ProformaFixedAssetsConfig = {
    ...defaults.fixedAssetsConfig,
    ...(savedConfig?.fixedAssetsConfig ?? {}),
    annualDepreciationBase:
      incomeResult.driversConfig.annualDepreciationNominal ??
      defaults.fixedAssetsConfig.annualDepreciationBase,
  };
  const financingConfig: ProformaFinancingConfig = {
    ...defaults.financingConfig,
    ...(savedConfig?.financingConfig ?? {}),
  };
  const useNwcSafetyGuard =
    savedConfig?.useNwcSafetyGuard !== undefined ? savedConfig.useNwcSafetyGuard : true;

  // Titik tolak Basis T-1: pilih persis tahun referenceYear bila ada, atau tahun terakhir <= referenceYear
  const exactRef =
    referenceYear !== undefined ? eligible.find((d) => d.year === referenceYear) : undefined;
  const latestHistorical = exactRef ?? eligible[eligible.length - 1];
  const baseYearData = createBaseYearNeraca(latestHistorical, referenceYear ?? incomeResult.baseYear);

  const baseCase = calculateScenarioBalanceSheet(
    incomeResult.baseCase,
    baseYearData,
    workingCapitalConfig,
    fixedAssetsConfig,
    financingConfig,
    useNwcSafetyGuard
  );

  const optimistic = calculateScenarioBalanceSheet(
    incomeResult.optimistic,
    baseYearData,
    workingCapitalConfig,
    fixedAssetsConfig,
    financingConfig,
    useNwcSafetyGuard
  );

  const pessimistic = calculateScenarioBalanceSheet(
    incomeResult.pessimistic,
    baseYearData,
    workingCapitalConfig,
    fixedAssetsConfig,
    financingConfig,
    useNwcSafetyGuard
  );

  const taxAuditTrail = generateBalanceSheetTaxAuditTrail(baseCase, companyName);

  return {
    baseYear: baseYearData.yearNumber,
    useNwcSafetyGuard,
    historicalWorkingCapitalBaselines: baselines,
    workingCapitalConfig,
    fixedAssetsConfig,
    financingConfig,
    baseCase,
    optimistic,
    pessimistic,
    taxAuditTrail,
  };
}

/**
 * Format string rupiah rapi untuk Markdown
 */
function formatRp(val: number): string {
  const rounded = Math.round(val);
  if (rounded < 0) {
    return `(${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Math.abs(rounded))})`;
  }
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(rounded);
}

/**
 * Menghasilkan tabel Markdown Proforma Neraca lengkap
 */
export function generateProformaBalanceSheetMarkdownTable(
  scenario: ProformaBalanceSheetScenario,
  companyName: string
): string {
  const years = [scenario.baseYearData, ...scenario.years];
  const headers = ['Komponen Neraca Proforma (Rp)', ...years.map((y) => y.label)];
  const divider = headers.map((_, i) => (i === 0 ? ':---' : '---:'));

  const rows: string[][] = [
    ['**AKTIVA LANCAR**', ...years.map(() => '')],
    ['Kas dan Setara Kas', ...years.map((y) => formatRp(y.kasDanSetaraKas))],
    ['Piutang Usaha', ...years.map((y) => formatRp(y.piutangUsaha))],
    ['Persediaan', ...years.map((y) => formatRp(y.persediaan))],
    ['Aktiva Lancar Lainnya', ...years.map((y) => formatRp(y.aktivaLancarLainnya))],
    ['**Jumlah Aktiva Lancar**', ...years.map((y) => `**${formatRp(y.totalAktivaLancar)}**`)],

    ['**AKTIVA TIDAK LANCAR**', ...years.map(() => '')],
    ['Aset Tetap Bruto', ...years.map((y) => formatRp(y.asetTetapBruto))],
    [
      '(-) Akumulasi Penyusutan',
      ...years.map((y) => `(${formatRp(Math.abs(y.akumulasiPenyusutan))})`),
    ],
    ['Aset Tetap Bersih (Net PP&E)', ...years.map((y) => formatRp(y.asetTetapBersih))],
    ['Aktiva Tidak Lancar Lainnya', ...years.map((y) => formatRp(y.aktivaTidakLancarLainnya))],
    [
      '**Jumlah Aktiva Tidak Lancar**',
      ...years.map((y) => `**${formatRp(y.totalAktivaTidakLancar)}**`),
    ],

    ['**JUMLAH AKTIVA**', ...years.map((y) => `**${formatRp(y.totalAktiva)}**`)],

    ['**KEWAJIBAN LANCAR**', ...years.map(() => '')],
    ['Hutang Usaha', ...years.map((y) => formatRp(y.hutangUsaha))],
    ['Hutang Bank Jangka Pendek', ...years.map((y) => formatRp(y.hutangBankJangkaPendek))],
    ['Kewajiban Lancar Lainnya', ...years.map((y) => formatRp(y.kewajibanLancarLainnya))],
    [
      '**Jumlah Kewajiban Lancar**',
      ...years.map((y) => `**${formatRp(y.totalKewajibanLancar)}**`),
    ],

    ['**KEWAJIBAN JANGKA PANJANG**', ...years.map(() => '')],
    ['Hutang Bank Jangka Panjang', ...years.map((y) => formatRp(y.hutangBankJangkaPanjang))],
    [
      'Kewajiban Jangka Panjang Lainnya',
      ...years.map((y) => formatRp(y.kewajibanTidakLancarLainnya)),
    ],
    [
      '**Jumlah Kewajiban Tidak Lancar**',
      ...years.map((y) => `**${formatRp(y.totalKewajibanTidakLancar)}**`),
    ],

    ['**JUMLAH KEWAJIBAN**', ...years.map((y) => `**${formatRp(y.totalKewajiban)}**`)],

    ['**EKUITAS**', ...years.map(() => '')],
    ['Modal Saham Disetor', ...years.map((y) => formatRp(y.modalSaham))],
    ['Saldo Laba (Retained Earnings)', ...years.map((y) => formatRp(y.saldoLaba))],
    ['Ekuitas Lain-Lain', ...years.map((y) => formatRp(y.ekuitasLainLain))],
    ['**JUMLAH EKUITAS**', ...years.map((y) => `**${formatRp(y.totalEkuitas)}**`)],

    [
      '**JUMLAH PASIVA (KEWAJIBAN & EKUITAS)**',
      ...years.map((y) => `**${formatRp(y.totalKewajibanDanEkuitas)}**`),
    ],
    [
      '**Selisih Neraca (Aktiva - Pasiva)**',
      ...years.map((y) => `Rp ${formatRp(y.selisihNeraca)} (${y.neracaSeimbang ? 'Seimbang' : 'Cek'})`),
    ],

    ['**ANALISIS MODAL KERJA & SIKLUS OPERASIONAL**', ...years.map(() => '')],
    ['Modal Kerja Bersih (NWC Akuntansi)', ...years.map((y) => formatRp(y.nwc))],
    ['NWC Operasional (excl. Cash & Debt)', ...years.map((y) => formatRp(y.nwcOperational))],
    ['Perubahan NWC (Δ NWC)', ...years.map((y) => formatRp(y.deltaNWC))],
    ['Days Sales Outstanding (DSO)', ...years.map((y) => `${y.dso} Hari`)],
    ['Days Inventory Outstanding (DIO)', ...years.map((y) => `${y.dio} Hari`)],
    ['Days Payable Outstanding (DPO)', ...years.map((y) => `${y.dpo} Hari`)],
    ['Cash Conversion Cycle (CCC)', ...years.map((y) => `${y.cashConversionCycle} Hari`)],

    ['**INDIKATOR LIKUIDITAS & SOLVABILITAS**', ...years.map(() => '')],
    ['Current Ratio (x)', ...years.map((y) => `${y.currentRatio}x`)],
    ['Quick Ratio (x)', ...years.map((y) => `${y.quickRatio}x`)],
    ['Cash Ratio (x)', ...years.map((y) => `${y.cashRatio}x`)],
    ['Debt to Equity Ratio (DER) [Max 4.0x]', ...years.map((y) => `${y.debtToEquityRatio}x`)],
    ['Debt to Asset Ratio (DAR %)', ...years.map((y) => `${y.debtToAssetRatio}%`)],
    ['Return on Equity (ROE %)', ...years.map((y) => `${y.returnOnEquity}%`)],
  ];

  let md = `### Proforma Neraca & Modal Kerja - Skenario ${scenario.scenarioName}\n`;
  md += `**Entitas:** ${companyName} | **Standar Pelaporan:** SPI 330 & Form 8A-6 Lampiran SPT 1771\n\n`;
  md += `| ${headers.join(' | ')} |\n`;
  md += `| ${divider.join(' | ')} |\n`;
  rows.forEach((r) => {
    md += `| ${r.join(' | ')} |\n`;
  });

  return md;
}

/**
 * Menghasilkan data TSV untuk disalin langsung ke Microsoft Excel / Google Sheets
 */
export function generateProformaBalanceSheetTSV(scenario: ProformaBalanceSheetScenario): string {
  const years = [scenario.baseYearData, ...scenario.years];
  const header = ['Akun Neraca Proforma', ...years.map((y) => y.label)].join('\t');

  const lines = [
    header,
    ['Kas dan Setara Kas', ...years.map((y) => y.kasDanSetaraKas)].join('\t'),
    ['Piutang Usaha', ...years.map((y) => y.piutangUsaha)].join('\t'),
    ['Persediaan', ...years.map((y) => y.persediaan)].join('\t'),
    ['Aktiva Lancar Lainnya', ...years.map((y) => y.aktivaLancarLainnya)].join('\t'),
    ['Total Aktiva Lancar', ...years.map((y) => y.totalAktivaLancar)].join('\t'),
    ['Aset Tetap Bruto', ...years.map((y) => y.asetTetapBruto)].join('\t'),
    ['Akumulasi Penyusutan', ...years.map((y) => -y.akumulasiPenyusutan)].join('\t'),
    ['Aset Tetap Bersih (Net PP&E)', ...years.map((y) => y.asetTetapBersih)].join('\t'),
    ['Aktiva Tidak Lancar Lainnya', ...years.map((y) => y.aktivaTidakLancarLainnya)].join('\t'),
    ['Total Aktiva', ...years.map((y) => y.totalAktiva)].join('\t'),
    ['Hutang Usaha', ...years.map((y) => y.hutangUsaha)].join('\t'),
    ['Hutang Bank Jangka Pendek', ...years.map((y) => y.hutangBankJangkaPendek)].join('\t'),
    ['Kewajiban Lancar Lainnya', ...years.map((y) => y.kewajibanLancarLainnya)].join('\t'),
    ['Total Kewajiban Lancar', ...years.map((y) => y.totalKewajibanLancar)].join('\t'),
    ['Hutang Bank Jangka Panjang', ...years.map((y) => y.hutangBankJangkaPanjang)].join('\t'),
    ['Kewajiban Jangka Panjang Lainnya', ...years.map((y) => y.kewajibanTidakLancarLainnya)].join('\t'),
    ['Total Kewajiban', ...years.map((y) => y.totalKewajiban)].join('\t'),
    ['Modal Saham', ...years.map((y) => y.modalSaham)].join('\t'),
    ['Saldo Laba', ...years.map((y) => y.saldoLaba)].join('\t'),
    ['Ekuitas Lain-Lain', ...years.map((y) => y.ekuitasLainLain)].join('\t'),
    ['Total Ekuitas', ...years.map((y) => y.totalEkuitas)].join('\t'),
    ['Total Pasiva (Kewajiban & Ekuitas)', ...years.map((y) => y.totalKewajibanDanEkuitas)].join('\t'),
    ['Selisih Neraca', ...years.map((y) => y.selisihNeraca)].join('\t'),
    ['NWC Operasional', ...years.map((y) => y.nwcOperational)].join('\t'),
    ['Perubahan NWC (Delta NWC)', ...years.map((y) => y.deltaNWC)].join('\t'),
    ['DSO (Hari)', ...years.map((y) => y.dso)].join('\t'),
    ['DIO (Hari)', ...years.map((y) => y.dio)].join('\t'),
    ['DPO (Hari)', ...years.map((y) => y.dpo)].join('\t'),
    ['Cash Conversion Cycle (Hari)', ...years.map((y) => y.cashConversionCycle)].join('\t'),
    ['Current Ratio', ...years.map((y) => y.currentRatio)].join('\t'),
    ['Debt to Equity Ratio (DER)', ...years.map((y) => y.debtToEquityRatio)].join('\t'),
  ];

  return lines.join('\n');
}

/**
 * Menyusun teks kertas kerja Tax Audit Trail Proforma Neraca
 */
export function generateProformaBalanceSheetAuditTrailText(
  result: ProformaBalanceSheetResult,
  companyName: string
): string {
  const { taxAuditTrail, baseYear, baseCase } = result;
  const firstYear = baseCase.years[0]?.yearNumber ?? baseYear + 1;
  const lastYear = baseCase.years[baseCase.years.length - 1]?.yearNumber ?? baseYear + 5;

  return `CATATAN KEPATUHAN PAJAK & DEFENSIBILITAS (TAX AUDIT TRAIL)
PROYEKSI NERACA & MODAL KERJA 5 TAHUN (${firstYear} s.d. ${lastYear})
ENTITAS: ${companyName}
TAHUN DASAR SPT (T-1): ${baseYear}

1. DASAR HUKUM & STANDAR REGULASI
${taxAuditTrail.dasarHukum.map((d) => '- ' + d).join('\n')}

2. ANALISIS BATAS UTANG TERHADAP MODAL (PMK 169/PMK.010/2015)
${taxAuditTrail.pmk169DERAnalysis}

3. PENGUJIAN KEWAJARAN MODAL KERJA (PMK 172/2023 BAB III PKKU)
${taxAuditTrail.pmk172WorkingCapitalAudit}

4. KONSISTENSI MODEL PENILAIAN TERINTEGRASI (SPI 330)
${taxAuditTrail.spi330ConsistencyValidation}

5. EVALUASI LIKUIDITAS & SOLVABILITAS (GOING CONCERN)
${taxAuditTrail.liquiditySolvencyConclusion}
`;
}
