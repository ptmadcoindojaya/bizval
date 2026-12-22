import { ComputedNeracaYear } from '../types/financial';
import {
  ProFormaIncomeStatementResult,
  ProformaScenarioResult,
} from '../types/proformaIncome';
import {
  ProformaBalanceSheetResult,
  ProformaBalanceSheetScenario,
} from '../types/proformaBalanceSheet';
import {
  CapitalDetailsConfig,
  CashFlowYearMetrics,
  DiscountRateConfig,
  FullValuationModelResult,
  MultiMethodComparisonDetails,
  NtavValuationDetails,
  SensitivityMatrixCell,
  Stage4ComputedBundle,
  Stage4SavedConfig,
  TerminalValueConfig,
  ValuationMethod,
  ValuationSummaryResult,
  ValuationTaxAuditTrail,
  WaterfallValuationResult,
} from '../types/dcfValuation';
import { JenisPerusahaan, PengendalianSaham, SahamYangDinilai } from '../types/dlom';
import {
  ComputedYearMetrics,
  ValuationInputs,
  ValuationProject,
  ValuationResult,
} from '../types/valuation';
import { MacroBenchmarkComparison } from './macroKluRegistry';
import { Stage2CostOfCapitalResult } from './costOfCapitalEngine';
import {
  calculateDlomModel,
  cloneInitialDlomFactors,
  getValidPengendalianOptions,
  lookupDlomBenchmark,
} from './dlomCalculations';
import { calculateDlocModel, cloneInitialDlocFactors } from './dlocCalculations';

/**
 * Nilai default konfigurasi tingkat diskonto (Discount Rate - WACC / CAPM)
 */
export function getDefaultDiscountRateConfig(effectiveTaxRate: number = 22.0): DiscountRateConfig {
  return {
    riskFreeRateRf: 6.75,
    betaEquity: 0.95,
    marketRiskPremiumMRP: 5.5,
    sizeCompanyRiskPremiumSCRP: 1.5,
    preTaxCostOfDebt: 8.65,
    effectiveTaxRate,
    targetDebtWeightPct: 20.0,
    targetEquityWeightPct: 80.0,
    useHistoricalCapitalStructure: false,
  };
}

/**
 * Nilai default konfigurasi Nilai Terminal (Terminal Value)
 */
export function getDefaultTerminalValueConfig(): TerminalValueConfig {
  return {
    method: 'gordon',
    longTermGrowthRateG: 2.5,
    exitMultipleEVtoEBITDA: 7.5,
  };
}

/**
 * Nilai default permodalan & saham beredar
 */
export function getDefaultCapitalConfig(
  paidInCapital: number = 0,
  parValue: number = 1000,
  customShares?: number
): CapitalDetailsConfig {
  const shares =
    customShares && customShares > 0
      ? customShares
      : parValue > 0 && paidInCapital > 0
        ? Math.round(paidInCapital / parValue)
        : 0;
  return {
    totalSharesOutstanding: shares,
    parValuePerShare: parValue,
    nonOperatingAssets: 0,
  };
}

/**
 * Menghitung Cost of Equity (Ke), Cost of Debt (Kd), dan WACC (Formula Legacy valuationCalculations.ts)
 */
export function calculateWACC(config: DiscountRateConfig): FullValuationModelResult['waccBreakdown'] {
  // 1. Cost of Equity via CAPM: Ke = Rf + (Beta * MRP) + CRP + SCRP
  const crp = config.countryRiskPremiumCRP ?? 0;
  const ke =
    config.riskFreeRateRf +
    config.betaEquity * config.marketRiskPremiumMRP +
    crp +
    config.sizeCompanyRiskPremiumSCRP;

  // 2. Cost of Debt After Tax: Kd = PreTax * (1 - t)
  const taxRateDecimal = config.effectiveTaxRate / 100;
  const kdAfterTax = config.preTaxCostOfDebt * (1 - taxRateDecimal);

  // 3. Struktur Modal (Bobot Utang & Ekuitas)
  const totalWeight = config.targetDebtWeightPct + config.targetEquityWeightPct;
  const wd = totalWeight > 0 ? config.targetDebtWeightPct / totalWeight : 0.2;
  const we = totalWeight > 0 ? config.targetEquityWeightPct / totalWeight : 0.8;

  // 4. WACC: (We * Ke) + (Wd * Kd * (1 - t))
  const wacc = we * ke + wd * kdAfterTax;

  const taxShieldNote = `Sesuai Pasal 6 ayat (1) huruf a UU PPh dan PMK 169/2015, bunga pinjaman perbankan diakui sebagai biaya pengurang fiskal (deductible expense), menghasilkan perisai pajak efektif sebesar ${(config.preTaxCostOfDebt * taxRateDecimal).toFixed(2)}% (Kd setelah pajak: ${kdAfterTax.toFixed(2)}%).`;

  return {
    costOfEquityKe: Number(ke.toFixed(2)),
    costOfDebtPreTax: Number(config.preTaxCostOfDebt.toFixed(2)),
    costOfDebtAfterTaxKd: Number(kdAfterTax.toFixed(2)),
    weightDebtWd: Number((wd * 100).toFixed(1)),
    weightEquityWe: Number((we * 100).toFixed(1)),
    wacc: Number(wacc.toFixed(2)),
    taxShieldDeductibilityNote: taxShieldNote,
  };
}

/**
 * Menghitung Proyeksi Arus Kas Bebas 5 Tahun (FCFF dan FCFE)
 */
export function calculateCashFlowProjections(
  incomeScenario: ProformaScenarioResult,
  balanceScenario: ProformaBalanceSheetScenario,
  waccBreakdown: FullValuationModelResult['waccBreakdown'],
  effectiveTaxRate: number = 22.0
): CashFlowYearMetrics[] {
  const result: CashFlowYearMetrics[] = [];
  const waccRate = waccBreakdown.wacc / 100;
  const keRate = waccBreakdown.costOfEquityKe / 100;
  const len = Math.min(incomeScenario.years.length, balanceScenario.years.length);

  for (let i = 0; i < len; i++) {
    const yrInc = incomeScenario.years[i];
    const yrBal = balanceScenario.years[i];
    const prevBal = i === 0 ? balanceScenario.baseYearData : balanceScenario.years[i - 1];

    const revenue = yrInc.revenue;
    const ebit = yrInc.operatingIncomeEBIT;
    const otherIncome = yrInc.otherIncome ?? 0;
    const interestExpense = yrInc.interestExpense ?? 0;
    const ebt = yrInc.earningsBeforeTaxEBT ?? ebit + otherIncome - interestExpense;
    const corporateTaxExpense = yrInc.corporateTaxExpense ?? 0;
    const taxRate =
      yrInc.effectiveTaxRate > 0 ? yrInc.effectiveTaxRate / 100 : effectiveTaxRate / 100;

    // Laba Bersih Setelah Pajak (EAT) ditarik langsung dari Proforma Laba Rugi (T..T+4)
    const netIncome = yrInc.netIncome ?? ebt - corporateTaxExpense;

    // NOPAT = EAT + Beban Bunga * (1 - t)
    const afterTaxInterest = Math.round(interestExpense * (1 - taxRate));
    const nopat = netIncome + afterTaxInterest;

    const depreciation = yrInc.depreciationExpense;
    const capex = yrBal.capex;
    const deltaNWC = yrBal.deltaNWC;

    // Net Borrowing = Perubahan utang berbunga (Kredit Modal Kerja + Pinjaman Jangka Panjang)
    const deltaShortDebt = yrBal.hutangBankJangkaPendek - prevBal.hutangBankJangkaPendek;
    const deltaLongDebt = yrBal.hutangBankJangkaPanjang - prevBal.hutangBankJangkaPanjang;
    const netBorrowing = deltaShortDebt + deltaLongDebt;

    // 1. FCFF = NOPAT + Depresiasi - Capex - Delta NWC
    const fcff = nopat + depreciation - capex - deltaNWC;

    // 2. FCFE = EAT + Depresiasi - Capex - Delta NWC + Net Borrowing
    const fcfe = netIncome + depreciation - capex - deltaNWC + netBorrowing;

    // Discounting (Year-End period: t = 1, 2, 3, 4, 5)
    const t = yrInc.yearIndex;
    const dfWACC = 1 / Math.pow(1 + waccRate, t);
    const dfKe = 1 / Math.pow(1 + keRate, t);

    const pvFCFF = Math.round(fcff * dfWACC);
    const pvFCFE = Math.round(fcfe * dfKe);

    result.push({
      yearIndex: t,
      yearNumber: yrInc.yearNumber,
      label: yrInc.label,
      revenue,
      ebit,
      otherIncome,
      interestExpense,
      ebt,
      corporateTaxExpense,
      effectiveTaxRate: Number((taxRate * 100).toFixed(2)),
      nopat,
      netIncome,
      depreciation,
      capex,
      deltaNWC,
      deltaNWCMethod: yrBal.deltaNWCMethod,
      isNwcSpikeWarning: yrBal.isNwcSpikeWarning,
      nwcToEbitRatio: yrBal.nwcToEbitRatio,
      nwcWarningMessage: yrBal.nwcWarningMessage,
      netBorrowing,
      fcff,
      fcfe,
      discountPeriod: t,
      discountFactorWACC: Number(dfWACC.toFixed(4)),
      discountFactorKe: Number(dfKe.toFixed(4)),
      pvFCFF,
      pvFCFE,
    });
  }

  return result;
}

/**
 * Menghitung Nilai Terminal dan Rekapitulasi Valuasi (FCFF / FCFE)
 */
export function calculateValuationSummary(
  method: ValuationMethod,
  cashFlows: CashFlowYearMetrics[],
  incomeScenario: ProformaScenarioResult,
  balanceScenario: ProformaBalanceSheetScenario,
  waccBreakdown: FullValuationModelResult['waccBreakdown'],
  terminalConfig: TerminalValueConfig,
  capitalConfig: CapitalDetailsConfig
): ValuationSummaryResult {
  const discountRate = method === 'FCFF' ? waccBreakdown.wacc : waccBreakdown.costOfEquityKe;
  const discountRateLabel =
    method === 'FCFF'
      ? `WACC (${waccBreakdown.wacc.toFixed(2)}%)`
      : `Cost of Equity / Ke (${waccBreakdown.costOfEquityKe.toFixed(2)}%)`;
  const r = discountRate / 100;
  const g = terminalConfig.longTermGrowthRateG / 100;

  const baseT0Bal = balanceScenario.baseYearData;
  const cashAndEquivalents = baseT0Bal.kasDanSetaraKas;
  const totalInterestBearingDebt =
    baseT0Bal.hutangBankJangkaPendek + baseT0Bal.hutangBankJangkaPanjang;
  const nonOperatingAssets = capitalConfig.nonOperatingAssets || 0;
  const netDebt = totalInterestBearingDebt - cashAndEquivalents;

  if (cashFlows.length === 0) {
    return {
      method,
      discountRateApplied: Number(discountRate.toFixed(2)),
      discountRateLabel,
      sumPvFCF: 0,
      terminalYearFCF: 0,
      terminalValueNominal: 0,
      discountFactorTerminal: 1,
      pvTerminalValue: 0,
      terminalValuePctOfTotal: 0,
      enterpriseValue: 0,
      cashAndEquivalents,
      nonOperatingAssets,
      totalInterestBearingDebt,
      netDebt,
      indicativeEquityValue: 0,
      totalShares: Math.max(0, capitalConfig.totalSharesOutstanding),
      valuePerShare: 0,
      parValuePerShare: capitalConfig.parValuePerShare || 1000,
      priceToBookValuePBV: 0,
      priceToEarningsPE: 0,
    };
  }

  // 1. Jumlah PV Arus Kas Periode Eksplisit (T s.d. T+4)
  const sumPvFCF = cashFlows.reduce(
    (acc, row) => acc + (method === 'FCFF' ? row.pvFCFF : row.pvFCFE),
    0
  );

  // 2. Nilai Terminal (Tahun Terminal)
  const lastYearCF = cashFlows[cashFlows.length - 1];
  const lastYearInc = incomeScenario.years[incomeScenario.years.length - 1];
  const lastYearBal = balanceScenario.years[balanceScenario.years.length - 1];
  const terminalPeriod = lastYearCF.discountPeriod || cashFlows.length;

  const terminalYearFCF = method === 'FCFF' ? lastYearCF.fcff : lastYearCF.fcfe;

  let terminalValueNominal = 0;
  if (terminalConfig.method === 'gordon') {
    const spread = Math.max(0.005, r - g);
    terminalValueNominal = Math.round((terminalYearFCF * (1 + g)) / spread);
  } else {
    const operatingEbitda5 = lastYearInc.ebitda;
    const totalEbitdaWithOther5 = lastYearInc.ebitda + (lastYearInc.otherIncome || 0);
    const effectiveEbitda5 =
      operatingEbitda5 > 0 ? operatingEbitda5 : Math.max(0, totalEbitdaWithOther5);
    if (method === 'FCFF') {
      terminalValueNominal = Math.round(effectiveEbitda5 * terminalConfig.exitMultipleEVtoEBITDA);
    } else {
      const debt5 = lastYearBal.hutangBankJangkaPendek + lastYearBal.hutangBankJangkaPanjang;
      const cash5 = lastYearBal.kasDanSetaraKas;
      terminalValueNominal = Math.round(
        effectiveEbitda5 * terminalConfig.exitMultipleEVtoEBITDA - debt5 + cash5
      );
    }
  }

  const discountFactorTerminal = 1 / Math.pow(1 + r, terminalPeriod);
  const pvTerminalValue = Math.round(terminalValueNominal * discountFactorTerminal);

  // 3. Nilai Perusahaan & Ekuitas
  let enterpriseValue = 0;
  let indicativeEquityValue = 0;

  if (method === 'FCFF') {
    enterpriseValue = sumPvFCF + pvTerminalValue;
    indicativeEquityValue =
      enterpriseValue + cashAndEquivalents + nonOperatingAssets - totalInterestBearingDebt;
  } else {
    indicativeEquityValue = sumPvFCF + pvTerminalValue + nonOperatingAssets;
    enterpriseValue = indicativeEquityValue + netDebt;
  }

  const totalValue = sumPvFCF + pvTerminalValue;
  const terminalValuePctOfTotal =
    totalValue > 0 ? Number(((pvTerminalValue / totalValue) * 100).toFixed(1)) : 0;

  // 4. Nilai Per Lembar Saham & Rasio Pasar
  const totalShares =
    capitalConfig.totalSharesOutstanding > 0 ? capitalConfig.totalSharesOutstanding : 0;
  const valuePerShare =
    totalShares > 0 ? Number((indicativeEquityValue / totalShares).toFixed(2)) : 0;
  const parValuePerShare = Math.max(0, capitalConfig.parValuePerShare || 0);

  const bookValueEquityT0 = baseT0Bal.totalEkuitas;
  const pbv =
    bookValueEquityT0 > 0 ? Number((indicativeEquityValue / bookValueEquityT0).toFixed(2)) : 0;

  const netIncomeRef =
    baseT0Bal.netIncome > 0
      ? baseT0Bal.netIncome
      : incomeScenario.years[0]?.netIncome && incomeScenario.years[0].netIncome > 0
        ? incomeScenario.years[0].netIncome
        : 0;
  const pe = netIncomeRef > 0 ? Number((indicativeEquityValue / netIncomeRef).toFixed(2)) : 0;

  return {
    method,
    discountRateApplied: Number(discountRate.toFixed(2)),
    discountRateLabel,
    sumPvFCF,
    terminalYearFCF,
    terminalValueNominal,
    discountFactorTerminal: Number(discountFactorTerminal.toFixed(4)),
    pvTerminalValue,
    terminalValuePctOfTotal,
    enterpriseValue,
    cashAndEquivalents,
    nonOperatingAssets,
    totalInterestBearingDebt,
    netDebt,
    indicativeEquityValue,
    totalShares,
    valuePerShare,
    parValuePerShare,
    priceToBookValuePBV: pbv,
    priceToEarningsPE: pe,
  };
}

/**
 * Menghasilkan Matriks Sensitivitas 5x5: Discount Rate vs Terminal Growth Rate
 */
export function generateSensitivityMatrix(
  method: ValuationMethod,
  cashFlows: CashFlowYearMetrics[],
  incomeScenario: ProformaScenarioResult,
  balanceScenario: ProformaBalanceSheetScenario,
  baseDiscountRate: number,
  baseGrowthRate: number,
  capitalConfig: CapitalDetailsConfig,
  waccBreakdown: FullValuationModelResult['waccBreakdown']
): {
  discountRates: number[];
  growthRates: number[];
  cells: SensitivityMatrixCell[][];
} {
  const discountRates = [
    Number(Math.max(1.0, baseDiscountRate - 1.5).toFixed(2)),
    Number(Math.max(1.0, baseDiscountRate - 0.75).toFixed(2)),
    Number(baseDiscountRate.toFixed(2)),
    Number((baseDiscountRate + 0.75).toFixed(2)),
    Number((baseDiscountRate + 1.5).toFixed(2)),
  ];

  const growthRates = [
    Number(Math.max(0.0, baseGrowthRate - 1.0).toFixed(2)),
    Number(Math.max(0.0, baseGrowthRate - 0.5).toFixed(2)),
    Number(baseGrowthRate.toFixed(2)),
    Number((baseGrowthRate + 0.5).toFixed(2)),
    Number((baseGrowthRate + 1.0).toFixed(2)),
  ];

  const cells: SensitivityMatrixCell[][] = [];

  for (let rIdx = 0; rIdx < discountRates.length; rIdx++) {
    const rVal = discountRates[rIdx];
    const rowCells: SensitivityMatrixCell[] = [];

    for (let gIdx = 0; gIdx < growthRates.length; gIdx++) {
      const gVal = growthRates[gIdx];
      const rRate = rVal / 100;

      // Recalculate PV explicit cash flows under perturbed discount rate rVal
      const perturbedCFs: CashFlowYearMetrics[] = cashFlows.map((cf) => {
        const df = 1 / Math.pow(1 + rRate, cf.discountPeriod);
        return {
          ...cf,
          discountFactorWACC: method === 'FCFF' ? Number(df.toFixed(4)) : cf.discountFactorWACC,
          discountFactorKe: method === 'FCFE' ? Number(df.toFixed(4)) : cf.discountFactorKe,
          pvFCFF: method === 'FCFF' ? Math.round(cf.fcff * df) : cf.pvFCFF,
          pvFCFE: method === 'FCFE' ? Math.round(cf.fcfe * df) : cf.pvFCFE,
        };
      });

      const mockWacc: FullValuationModelResult['waccBreakdown'] = {
        ...waccBreakdown,
        wacc: rVal,
        costOfEquityKe: rVal,
      };

      const val = calculateValuationSummary(
        method,
        perturbedCFs,
        incomeScenario,
        balanceScenario,
        mockWacc,
        { method: 'gordon', longTermGrowthRateG: gVal, exitMultipleEVtoEBITDA: 7.5 },
        capitalConfig
      );

      rowCells.push({
        discountRate: rVal,
        growthRate: gVal,
        indicativeEquityValue: val.indicativeEquityValue,
        valuePerShare: val.valuePerShare,
        isBaseCase: rIdx === 2 && gIdx === 2,
      });
    }
    cells.push(rowCells);
  }

  return {
    discountRates,
    growthRates,
    cells,
  };
}

/**
 * Menyusun Catatan Kepatuhan Pajak & Defensibilitas (Tax Audit Trail) secara dinamis
 */
export function generateValuationTaxAuditTrail(params: {
  waccBreakdown: FullValuationModelResult['waccBreakdown'];
  discountConfig: DiscountRateConfig;
  terminalConfig: TerminalValueConfig;
  fcffVal: ValuationSummaryResult;
  companyName: string;
  baseYear: number;
  valuationYear: number;
  maxProjectedDer: number;
  macroGdpPct?: number;
  macroInflationPct?: number;
}): ValuationTaxAuditTrail {
  const {
    waccBreakdown,
    discountConfig,
    terminalConfig,
    fcffVal,
    companyName,
    baseYear,
    valuationYear,
    maxProjectedDer,
    macroGdpPct = 5.0,
    macroInflationPct = 2.5,
  } = params;

  const isDerCompliant = maxProjectedDer <= 4.0;
  const isTerminalGReasonable = terminalConfig.longTermGrowthRateG <= Math.max(macroGdpPct, 5.5);

  const crpNote =
    (discountConfig.countryRiskPremiumCRP ?? 0) > 0
      ? `, Country Risk Premium di luar beta (CRP = ${(discountConfig.countryRiskPremiumCRP ?? 0).toFixed(2)}%)`
      : '';
  const justifikasiDiscountRate = `Tingkat diskonto WACC sebesar ${waccBreakdown.wacc.toFixed(2)}% (Cost of Equity ${waccBreakdown.costOfEquityKe.toFixed(2)}%, Cost of Debt setelah pajak ${waccBreakdown.costOfDebtAfterTaxKd.toFixed(2)}%) ditentukan berdasarkan Capital Asset Pricing Model (CAPM) mengacu pada data pasar Basis T-1 (${baseYear}) untuk Tahun Penilaian T (${valuationYear}). Tingkat bebas risiko (Rf = ${discountConfig.riskFreeRateRf.toFixed(2)}%) mengacu pada yield SBN RI 10 Tahun, Equity Risk Premium (MRP = ${discountConfig.marketRiskPremiumMRP.toFixed(2)}%) mengacu pada benchmark Damodaran Basis ${baseYear}${crpNote}, dan Beta Ekuitas (${discountConfig.betaEquity.toFixed(2)}) mencerminkan struktur modal entitas. ${isDerCompliant ? `Rasio DER proyeksi maksimum (${maxProjectedDer.toFixed(2)}x) memenuhi batas 4:1 PMK 169/PMK.010/2015 sehingga tax shield bunga pinjaman dapat diakui penuh.` : `Perhatian: Rasio DER proyeksi maksimum (${maxProjectedDer.toFixed(2)}x) melampaui batas 4:1 PMK 169/PMK.010/2015 sehingga terdapat risiko koreksi fiskal sebagian atas beban bunga.`}`;

  const justifikasiTerminalGrowth = `Tingkat pertumbuhan abadi (Terminal Growth Rate / g) ditetapkan sebesar ${terminalConfig.longTermGrowthRateG.toFixed(2)}% per tahun. Berdasarkan Standar Penilaian Indonesia (SPI 330) dan PMK 172/2023, laju pertumbuhan terminal jangka panjang idealnya tidak melampaui proyeksi pertumbuhan ekonomi nominal/riil jangka panjang (PDB Basis ${baseYear}: ${macroGdpPct.toFixed(2)}%, Inflasi: ${macroInflationPct.toFixed(2)}%). ${isTerminalGReasonable ? 'Asumsi pertumbuhan terminal berada dalam rentang wajar dan defensibel untuk telaah otoritas pajak.' : 'Asumsi pertumbuhan terminal melebihi acuan PDB; penilai disarankan meninjau kembali atau menyiapkan justifikasi sektoral tambahan.'}`;

  const defensibilitasTransferPricing = `Valuasi saham ${companyName} menggunakan metode Discounted Cash Flow (DCF) pendekatan FCFF dan FCFE yang terintegrasi dengan proyeksi 3 laporan keuangan (Tahap 3) memenuhi Prinsip Kewajaran dan Kelaziman Usaha (PKKU / Arm's Length Principle) sesuai PMK Nomor 79 Tahun 2023 dan PMK Nomor 172 Tahun 2023. Indikasi nilai ekuitas DCF (sebelum penyesuaian DLOC & DLOM) tercatat sebesar Rp ${new Intl.NumberFormat('id-ID').format(Math.round(fcffVal.indicativeEquityValue))} (Rp ${new Intl.NumberFormat('id-ID').format(Math.round(fcffVal.valuePerShare))}/lembar).`;

  const kesimpulanValuasiPajak = `Berdasarkan pengujian analitis atas proyeksi arus kas bebas periode ${valuationYear}–${valuationYear + 4} (Basis T-1: ${baseYear}), tingkat diskonto WACC/Ke, dan nilai terminal, indikasi nilai dasar ekuitas perusahaan terverifikasi konsisten secara matematis dan siap dilanjutkan ke tahap penyesuaian DLOC & DLOM (Waterfall Method) sesuai SPI 330 dan PMK 79/2023.`;

  const armLengthChecklist: ValuationTaxAuditTrail['armLengthChecklist'] = [
    {
      parameter: `Tingkat Bebas Risiko (Rf — Basis T-1 ${baseYear})`,
      nilaiTerpilih: `${discountConfig.riskFreeRateRf.toFixed(2)}%`,
      rentangWajarBenchmark: 'Yield SBN RI 10-Thn (PHEI / IBPA / DJPPR)',
      regulasi: 'PMK 79/2023, PMK 172/2023 & SPI 330',
      status: discountConfig.riskFreeRateRf >= 4.0 && discountConfig.riskFreeRateRf <= 10.0 ? 'compliant' : 'warning',
      catatanFiskal: `Menggunakan acuan instrumen bebas risiko pemerintah tenor 10 tahun Basis ${baseYear}.`,
    },
    {
      parameter: `Premi Risiko Pasar (MRP/ERP — Basis T-1 ${baseYear})`,
      nilaiTerpilih: `${discountConfig.marketRiskPremiumMRP.toFixed(2)}%`,
      rentangWajarBenchmark: '5,00% – 8,50% (Damodaran Emerging Market / Indonesia)',
      regulasi: 'SPI 330 & Best Practice Penilaian Bisnis',
      status: discountConfig.marketRiskPremiumMRP >= 4.5 && discountConfig.marketRiskPremiumMRP <= 9.5 ? 'compliant' : 'warning',
      catatanFiskal: 'Mengacu pada data publikasi independen Aswath Damodaran untuk pasar Indonesia.',
    },
    {
      parameter: 'Biaya Utang Sebelum Pajak (Pre-Tax Kd)',
      nilaiTerpilih: `${waccBreakdown.costOfDebtPreTax.toFixed(2)}%`,
      rentangWajarBenchmark: 'Suku Bunga Kredit Rupiah SEKI BI Tabel I.26 (KI/KMK)',
      regulasi: 'Statistik Ekonomi Keuangan BI & PMK 172/2023',
      status: waccBreakdown.costOfDebtPreTax >= 5.0 && waccBreakdown.costOfDebtPreTax <= 15.0 ? 'compliant' : 'warning',
      catatanFiskal: 'Mencerminkan biaya pendanaan komersial yang wajar di pasar perbankan domestik.',
    },
    {
      parameter: 'Perisai Pajak Bunga Pinjaman (Tax Shield & DER)',
      nilaiTerpilih: `${isDerCompliant ? 'Deductible Penuh' : 'Perlu Pengujian DER'} (t = ${discountConfig.effectiveTaxRate.toFixed(1)}%)`,
      rentangWajarBenchmark: `DER Proyeksi ≤ 4,00x (Maks. Proyeksi: ${maxProjectedDer.toFixed(2)}x)`,
      regulasi: 'PMK No. 169/PMK.010/2015 Pasal 1 & 2',
      status: isDerCompliant ? 'compliant' : 'warning',
      catatanFiskal: isDerCompliant
        ? 'Rasio utang terhadap modal berada di bawah ambang batas fiskal 4:1.'
        : 'Rasio DER melampaui batas 4:1; pertimbangkan koreksi fiskal beban bunga.',
    },
    {
      parameter: 'Pertumbuhan Nilai Terminal (Terminal Growth / g)',
      nilaiTerpilih: `${terminalConfig.longTermGrowthRateG.toFixed(2)}%`,
      rentangWajarBenchmark: `≤ Pertumbuhan PDB Nasional (${macroGdpPct.toFixed(2)}%) / Inflasi`,
      regulasi: 'SPI 330 Penilaian Bisnis & OECD TP Guidelines',
      status: isTerminalGReasonable ? 'compliant' : 'warning',
      catatanFiskal: isTerminalGReasonable
        ? 'Asumsi pertumbuhan jangka panjang konservatif dan defensibel.'
        : 'Nilai g melampaui pertumbuhan PDB; risiko overvaluasi pada Terminal Value.',
    },
  ];

  return {
    dasarHukum: [
      'PMK No. 79 Tahun 2023 (Tata Cara Penilaian untuk Tujuan Perpajakan)',
      'PMK No. 172 Tahun 2023 (Penerapan Prinsip Kewajaran dan Kelaziman Usaha / TP Rules)',
      'PMK No. 169/PMK.010/2015 (Penentuan Batas Perbandingan Utang dan Modal untuk PPh)',
      'Undang-Undang PPh No. 7 Tahun 1983 stdtd UU HPP No. 7 Tahun 2021 (Pasal 6, 10, dan 18)',
      'Standar Penilaian Indonesia (SPI 330 - Penilaian Bisnis & KPUP)',
    ],
    justifikasiDiscountRate,
    justifikasiTerminalGrowth,
    defensibilitasTransferPricing,
    kesimpulanValuasiPajak,
    armLengthChecklist,
  };
}

/**
 * Fungsi Utama: Menghitung Model Valuasi Lengkap (DCF FCFF + FCFE)
 */
export function calculateFullValuationModel(
  incomeScenario: ProformaScenarioResult,
  balanceScenario: ProformaBalanceSheetScenario,
  discountConfig: DiscountRateConfig,
  terminalConfig: TerminalValueConfig,
  capitalConfig: CapitalDetailsConfig,
  companyName: string,
  options?: {
    valuationYear?: number;
    macroGdpPct?: number;
    macroInflationPct?: number;
  }
): FullValuationModelResult {
  const waccBreakdown = calculateWACC(discountConfig);

  const cashFlowYears = calculateCashFlowProjections(
    incomeScenario,
    balanceScenario,
    waccBreakdown,
    discountConfig.effectiveTaxRate
  );

  const fcffValuation = calculateValuationSummary(
    'FCFF',
    cashFlowYears,
    incomeScenario,
    balanceScenario,
    waccBreakdown,
    terminalConfig,
    capitalConfig
  );

  const fcfeValuation = calculateValuationSummary(
    'FCFE',
    cashFlowYears,
    incomeScenario,
    balanceScenario,
    waccBreakdown,
    terminalConfig,
    capitalConfig
  );

  const sensitivityMatrixFCFF = generateSensitivityMatrix(
    'FCFF',
    cashFlowYears,
    incomeScenario,
    balanceScenario,
    waccBreakdown.wacc,
    terminalConfig.longTermGrowthRateG,
    capitalConfig,
    waccBreakdown
  );

  const sensitivityMatrixFCFE = generateSensitivityMatrix(
    'FCFE',
    cashFlowYears,
    incomeScenario,
    balanceScenario,
    waccBreakdown.costOfEquityKe,
    terminalConfig.longTermGrowthRateG,
    capitalConfig,
    waccBreakdown
  );

  const baseYear = balanceScenario.baseYearData.yearNumber;
  const valuationYear = options?.valuationYear ?? baseYear + 1;

  const taxAuditTrail = generateValuationTaxAuditTrail({
    waccBreakdown,
    discountConfig,
    terminalConfig,
    fcffVal: fcffValuation,
    companyName,
    baseYear,
    valuationYear,
    maxProjectedDer: balanceScenario.maxDER,
    macroGdpPct: options?.macroGdpPct,
    macroInflationPct: options?.macroInflationPct,
  });

  return {
    baseYear,
    valuationYear,
    scenarioName: incomeScenario.scenarioName,
    companyName,
    waccBreakdown,
    discountRateConfig: discountConfig,
    terminalValueConfig: terminalConfig,
    capitalConfig,
    cashFlowYears,
    fcffValuation,
    fcfeValuation,
    sensitivityMatrixFCFF,
    sensitivityMatrixFCFE,
    taxAuditTrail,
  };
}

/**
 * Pendekatan Aset: Net Tangible Asset Value (NTAV) berbasis Neraca T-1
 */
export function calculateNtavDetails(params: {
  proFormaBalanceSheet: ProformaBalanceSheetResult;
  computedNeracaYears: ComputedNeracaYear[];
  navAssetAdjustment: number;
  navLiabilityAdjustment: number;
  totalShares: number;
}): NtavValuationDetails {
  const {
    proFormaBalanceSheet,
    computedNeracaYears,
    navAssetAdjustment,
    navLiabilityAdjustment,
    totalShares,
  } = params;

  const baseData = proFormaBalanceSheet.baseCase.baseYearData;
  const t0Year = baseData?.yearNumber || proFormaBalanceSheet.baseYear;
  const sortedHist = [...computedNeracaYears].sort((a, b) => a.year - b.year);
  const latestHist = sortedHist.find((y) => y.year === t0Year) || sortedHist[sortedHist.length - 1];

  const totalAssetsT0 = baseData?.totalAktiva ?? latestHist?.totalAktiva ?? 0;
  const currentAssetsT0 = baseData?.totalAktivaLancar ?? latestHist?.totalAktivaLancar ?? 0;
  const fixedAssetsNetT0 = baseData?.asetTetapBersih ?? latestHist?.totalAktivaTetapBersih ?? 0;
  const intangibleAssetsT0 = Math.max(0, latestHist?.hartaTidakBerwujud || 0);
  const otherAssetsT0 = Math.max(
    0,
    totalAssetsT0 - currentAssetsT0 - fixedAssetsNetT0 - intangibleAssetsT0
  );
  const tangibleAssetsT0 = Math.max(0, totalAssetsT0 - intangibleAssetsT0);

  const shortTermLiabT0 = baseData?.totalKewajibanLancar ?? latestHist?.totalHutangLancar ?? 0;
  const longTermLiabT0 =
    baseData?.totalKewajibanTidakLancar ?? latestHist?.totalKewajibanTidakLancar ?? 0;
  const totalLiabilitiesT0 =
    baseData?.totalKewajiban ?? latestHist?.totalKewajiban ?? shortTermLiabT0 + longTermLiabT0;
  const bookEquityT0 = totalAssetsT0 - totalLiabilitiesT0;

  const adjustedTotalAssets = tangibleAssetsT0 + navAssetAdjustment;
  const adjustedTotalLiabilities = totalLiabilitiesT0 + navLiabilityAdjustment;
  const navFairEquity100Pct = Math.max(0, adjustedTotalAssets - adjustedTotalLiabilities);
  const navValuePerShare = totalShares > 0 ? Math.round(navFairEquity100Pct / totalShares) : 0;

  return {
    t0Year,
    totalAssetsT0,
    currentAssetsT0,
    fixedAssetsNetT0,
    intangibleAssetsT0,
    otherAssetsT0,
    tangibleAssetsT0,
    shortTermLiabT0,
    longTermLiabT0,
    totalLiabilitiesT0,
    bookEquityT0,
    navAssetAdjustment,
    navLiabilityAdjustment,
    adjustedTotalAssets,
    adjustedTotalLiabilities,
    navFairEquity100Pct,
    navValuePerShare,
  };
}

/**
 * Waterfall Valuation Model (SPI 330 & PMK 172/2023):
 * Step 1: Indikasi Nilai Ekuitas 100% (Sebelum Diskon)
 * Step 2: Potongan DLOC (bila diterapkan) -> Marketable Minority Value
 * Step 3: Potongan DLOM -> Nilai Wajar Ekuitas 100% (FMV)
 * Step 4: Safety Floor SPT (bila FMV <= 0) -> Nilai per Lembar & Total Nilai Porsi Saham Dialihkan
 */
export function calculateWaterfallValuation(params: {
  indicativeEquityValue100Pct: number;
  dlocPct: number;
  dlomPct: number;
  applyDloc: boolean;
  applyDlom: boolean;
  isMinority: boolean;
  totalShares: number;
  sharesTransferred: number;
  ownershipPct: number;
  floorValuePerShare: number;
  companyName: string;
  baseApproachLabel: string;
  dlocScore?: number;
  dlomScore?: number;
}): WaterfallValuationResult {
  const {
    indicativeEquityValue100Pct,
    dlocPct,
    dlomPct,
    applyDloc,
    applyDlom,
    isMinority,
    totalShares,
    sharesTransferred,
    ownershipPct,
    floorValuePerShare,
    companyName,
    baseApproachLabel,
    dlocScore,
    dlomScore,
  } = params;

  const safeTotalShares = Math.max(0, totalShares);
  const safeSharesTransferred =
    safeTotalShares > 0
      ? Math.max(0, Math.min(safeTotalShares, sharesTransferred))
      : Math.max(0, sharesTransferred);
  const step1BaseEquity100Pct = Math.round(indicativeEquityValue100Pct);
  const step1ValuePerSharePreDiscounts =
    safeTotalShares > 0 ? step1BaseEquity100Pct / safeTotalShares : 0;

  // Step 2: DLOC
  const step2DlocPctApplied = applyDloc ? Math.max(0, Math.min(95, dlocPct)) : 0;
  const step2DlocDiscountRp = Math.round(step1BaseEquity100Pct * (step2DlocPctApplied / 100));
  const step2MarketableMinorityValue = step1BaseEquity100Pct - step2DlocDiscountRp;

  // Step 3: DLOM (applied sequentially after DLOC)
  const step3DlomPctApplied = applyDlom ? Math.max(0, Math.min(95, dlomPct)) : 0;
  const step3DlomDiscountRp = Math.round(
    step2MarketableMinorityValue * (step3DlomPctApplied / 100)
  );
  const step3FinalFairValueOfEquityRaw = step2MarketableMinorityValue - step3DlomDiscountRp;

  const totalEffectiveDiscountPct = Number(
    ((1 - (1 - step2DlocPctApplied / 100) * (1 - step3DlomPctApplied / 100)) * 100).toFixed(2)
  );

  // Step 4: Per Share & Safety Floor SPT Rule
  const step4ValuePerSharePostDiscountsRaw =
    safeTotalShares > 0 ? step3FinalFairValueOfEquityRaw / safeTotalShares : 0;
  const safeFloorPerShare = Math.max(0, floorValuePerShare);
  const isFloorSptActive =
    safeTotalShares > 0 && step4ValuePerSharePostDiscountsRaw <= 0 && safeFloorPerShare > 0;

  const step4ValuePerSharePostDiscounts = isFloorSptActive
    ? safeFloorPerShare
    : Math.max(0, step4ValuePerSharePostDiscountsRaw);

  const step3FinalFairValueOfEquity = isFloorSptActive
    ? Math.round(safeFloorPerShare * safeTotalShares)
    : Math.max(0, step3FinalFairValueOfEquityRaw);

  const step4TransferredSharesValue = Math.round(
    step4ValuePerSharePostDiscounts * safeSharesTransferred
  );
  const totalDiscountRp = Math.max(0, step1BaseEquity100Pct - step3FinalFairValueOfEquityRaw);

  const fmtRp = (v: number) => `Rp ${new Intl.NumberFormat('id-ID').format(Math.round(v))}`;
  const fmtNum = (v: number) => new Intl.NumberFormat('id-ID').format(Math.round(v));

  const taxAuditNarrative =
    `Berdasarkan metode penyesuaian bertingkat (Waterfall Method) sesuai SPI 330 dan PMK 79/2023 jo. PMK 172/2023 atas ekuitas ${companyName}: ` +
    `Tahap 1 — Indikasi Nilai Ekuitas 100% sebelum diskon (${baseApproachLabel}) ditetapkan sebesar ${fmtRp(step1BaseEquity100Pct)} (${fmtRp(step1ValuePerSharePreDiscounts)}/lembar). ` +
    `Tahap 2 — Penyesuaian Discount for Lack of Control (DLOC) ${applyDloc ? `diterapkan sebesar ${step2DlocPctApplied.toFixed(2)}%${dlocScore !== undefined ? ` (skor kuesioner ${dlocScore}/5)` : ''} karena objek merupakan porsi saham ${isMinority ? 'minoritas' : 'non-pengendali'} (${ownershipPct.toFixed(2)}%), sehingga potongan DLOC sebesar ${fmtRp(step2DlocDiscountRp)} dan Marketable Minority Value menjadi ${fmtRp(step2MarketableMinorityValue)}` : 'tidak diterapkan (0,00%) sehingga nilai tetap sebesar ' + fmtRp(step2MarketableMinorityValue)}. ` +
    `Tahap 3 — Penyesuaian Discount for Lack of Marketability (DLOM) ${applyDlom ? `diterapkan secara bertingkat sebesar ${step3DlomPctApplied.toFixed(2)}%${dlomScore !== undefined ? ` (skor kuesioner ${dlomScore}/10)` : ''} atas nilai pasca-DLOC, menghasilkan potongan DLOM sebesar ${fmtRp(step3DlomDiscountRp)} (diskon efektif kumulatif ${totalEffectiveDiscountPct.toFixed(2)}%)` : 'tidak diterapkan (0,00%)'}. ` +
    `Tahap 4 — ${isFloorSptActive ? `Karena nilai DCF pasca-diskon <= Rp 0, mekanisme pengaman batas bawah (Safety Floor SPT) aktif menggunakan Nilai Buku Ekuitas SPT T-1 sebesar ${fmtRp(safeFloorPerShare)}/lembar, sehingga ` : ''}Nilai Pasar Wajar (FMV) 100% Ekuitas ditetapkan sebesar ${fmtRp(step3FinalFairValueOfEquity)}, Nilai Wajar per Lembar sebesar ${fmtRp(step4ValuePerSharePostDiscounts)} (dari ${fmtNum(safeTotalShares)} lembar beredar), dan Total Nilai Pasar Wajar untuk porsi ${fmtNum(safeSharesTransferred)} lembar saham yang dialihkan (${ownershipPct.toFixed(2)}%) adalah sebesar ${fmtRp(step4TransferredSharesValue)}.`;

  return {
    step1BaseEquity100Pct,
    step1ValuePerSharePreDiscounts,
    applyDloc,
    isMinority,
    step2DlocPctApplied,
    step2DlocDiscountRp,
    step2MarketableMinorityValue,
    applyDlom,
    step3DlomPctApplied,
    step3DlomDiscountRp,
    step3FinalFairValueOfEquityRaw,
    step3FinalFairValueOfEquity,
    totalDiscountRp,
    totalEffectiveDiscountPct,
    totalShares: safeTotalShares,
    sharesTransferred: safeSharesTransferred,
    ownershipPct,
    step4ValuePerSharePostDiscountsRaw,
    step4ValuePerSharePostDiscounts,
    step4TransferredSharesValue,
    isFloorSptActive,
    floorValuePerShare: safeFloorPerShare,
    taxAuditNarrative,
  };
}

/**
 * Resolves Stage4SavedConfig with safe defaults synced from Identitas Wajib Pajak & Stage 3
 */
export function resolveStage4SavedConfig(params: {
  savedConfig?: Stage4SavedConfig;
  project: ValuationProject;
  isPassiveZeroSales: boolean;
}): Stage4SavedConfig {
  const { savedConfig, project, isPassiveZeroSales } = params;
  const totalShares = Math.max(
    0,
    project.metadata.totalSharesOutstanding || project.stage4.inputs.totalIssuedShares || 0
  );
  const sharesTransferred = Math.max(
    0,
    project.stage5.inputs.sharesTransferred ?? project.metadata.sharesOwnedOrTransferred ?? 0
  );
  const ownershipPct = totalShares > 0 ? (sharesTransferred / totalShares) * 100 : 0;
  const defaultSaham: SahamYangDinilai = ownershipPct < 50 ? 'Minoritas' : 'Mayoritas';
  const defaultJenis: JenisPerusahaan =
    project.metadata.legalEntityType === 'PT Tbk' ? 'Terbuka (Tbk)' : 'Non Terbuka (Ttp)';

  const effectiveSaham = savedConfig?.sahamYangDinilaiOverride ?? defaultSaham;
  const validPengendalian = getValidPengendalianOptions(effectiveSaham);
  const savedPengendalian = savedConfig?.pengendalian;
  const effectivePengendalian: PengendalianSaham =
    savedPengendalian && validPengendalian.includes(savedPengendalian)
      ? savedPengendalian
      : validPengendalian[0];

  const defaultBenchmark = lookupDlomBenchmark(defaultJenis, defaultSaham, effectivePengendalian);

  return {
    activeApproachMode:
      savedConfig?.activeApproachMode ?? (isPassiveZeroSales ? 'ntav' : 'dcf'),
    activeMethod: savedConfig?.activeMethod ?? 'FCFF',
    activeScenario: savedConfig?.activeScenario ?? 'Base Case',
    navAssetAdjustment:
      savedConfig?.navAssetAdjustment ?? project.stage4.inputs.fixedAssetRevaluationAdjustment ?? 0,
    navLiabilityAdjustment:
      savedConfig?.navLiabilityAdjustment ?? project.stage4.inputs.contingentLiabilityAdjustment ?? 0,
    jenisPerusahaanOverride: savedConfig?.jenisPerusahaanOverride,
    sahamYangDinilaiOverride: savedConfig?.sahamYangDinilaiOverride,
    pengendalian: effectivePengendalian,
    dlocFactors:
      savedConfig?.dlocFactors && savedConfig.dlocFactors.length === 5
        ? savedConfig.dlocFactors
        : cloneInitialDlocFactors(),
    dlomFactors:
      savedConfig?.dlomFactors && savedConfig.dlomFactors.length === 10
        ? savedConfig.dlomFactors
        : cloneInitialDlomFactors(),
    isCustomDlocRange: savedConfig?.isCustomDlocRange ?? false,
    customDlocMin: savedConfig?.customDlocMin ?? defaultBenchmark.rangeDlocMinPct,
    customDlocMax: savedConfig?.customDlocMax ?? defaultBenchmark.rangeDlocMaxPct,
    isCustomDlomRange: savedConfig?.isCustomDlomRange ?? false,
    customDlomMin: savedConfig?.customDlomMin ?? defaultBenchmark.rangeMinPct,
    customDlomMax: savedConfig?.customDlomMax ?? defaultBenchmark.rangeMaxPct,
    applyDlocOverride: savedConfig?.applyDlocOverride,
    applyDlom: savedConfig?.applyDlom ?? true,
    useManualDiscountOverride: savedConfig?.useManualDiscountOverride ?? false,
    manualDlocPct: savedConfig?.manualDlocPct ?? 30,
    manualDlomPct: savedConfig?.manualDlomPct ?? project.stage4.inputs.dlomPct ?? 30,
  };
}

/**
 * Orchestrates Bagian 4A (Indikasi Nilai Dasar) + Bagian 4B (DLOC & DLOM + Waterfall)
 * and outputs BOTH `Stage4ComputedBundle` AND the unified `ValuationResult` for Stage 5 & Stage 6.
 */
export function computeStage4FullBundle(params: {
  project: ValuationProject;
  computedNeracaYears: ComputedNeracaYear[];
  historicalMetrics: ComputedYearMetrics[];
  macroBenchmark: MacroBenchmarkComparison;
  costOfCapital: Stage2CostOfCapitalResult;
  proFormaIncome: ProFormaIncomeStatementResult;
  proFormaBalanceSheet: ProformaBalanceSheetResult;
  effectiveStage4Inputs: ValuationInputs;
  effectiveTaxRatePct: number;
  terminalGrowthRatePct: number;
}): {
  bundle: Stage4ComputedBundle;
  valuationResult: ValuationResult;
} {
  const {
    project,
    computedNeracaYears,
    historicalMetrics,
    macroBenchmark,
    proFormaIncome,
    proFormaBalanceSheet,
    effectiveStage4Inputs,
    effectiveTaxRatePct,
    terminalGrowthRatePct,
  } = params;

  const isPassiveZeroSales =
    proFormaIncome.baseRevenue <= 0 || Boolean(proFormaIncome.historicalBaseline.isPassiveEntity);

  const resolvedConfig = resolveStage4SavedConfig({
    savedConfig: project.stage4.config,
    project,
    isPassiveZeroSales,
  });

  // 1. Select active scenario from Stage 3 Pro-Forma
  const incomeScenario =
    resolvedConfig.activeScenario === 'Optimistis'
      ? proFormaIncome.optimistic
      : resolvedConfig.activeScenario === 'Pesimistis'
        ? proFormaIncome.pessimistic
        : proFormaIncome.baseCase;

  const balanceScenario =
    resolvedConfig.activeScenario === 'Optimistis'
      ? proFormaBalanceSheet.optimistic
      : resolvedConfig.activeScenario === 'Pesimistis'
        ? proFormaBalanceSheet.pessimistic
        : proFormaBalanceSheet.baseCase;

  // 2. Build DiscountRateConfig synced from Stage 2 / Stage 4 inputs (Basis T-1)
  const debtWeight = Math.max(0, Math.min(100, effectiveStage4Inputs.targetDebtWeightPct));
  const discountConfig: DiscountRateConfig = {
    riskFreeRateRf: effectiveStage4Inputs.riskFreeRatePct,
    betaEquity: effectiveStage4Inputs.betaLevered,
    marketRiskPremiumMRP: effectiveStage4Inputs.equityRiskPremiumPct,
    countryRiskPremiumCRP: effectiveStage4Inputs.countryRiskPremiumPct ?? 0,
    sizeCompanyRiskPremiumSCRP: Number(
      (
        effectiveStage4Inputs.sizePremiumPct + effectiveStage4Inputs.specificCompanyRiskPct
      ).toFixed(2)
    ),
    preTaxCostOfDebt: effectiveStage4Inputs.costOfDebtPreTaxPct,
    effectiveTaxRate: effectiveTaxRatePct,
    targetDebtWeightPct: debtWeight,
    targetEquityWeightPct: Number((100 - debtWeight).toFixed(2)),
    useHistoricalCapitalStructure: false,
  };

  const terminalConfig: TerminalValueConfig = {
    method: effectiveStage4Inputs.terminalMethod,
    longTermGrowthRateG: terminalGrowthRatePct,
    exitMultipleEVtoEBITDA: effectiveStage4Inputs.exitEvEbitdaMultiple,
  };

  const totalShares = Math.max(
    0,
    effectiveStage4Inputs.totalIssuedShares || project.metadata.totalSharesOutstanding || 0
  );
  const parValuePerShare = Math.max(0, project.metadata.parValuePerShare || 0);
  const capitalConfig: CapitalDetailsConfig = {
    totalSharesOutstanding: totalShares,
    parValuePerShare,
    nonOperatingAssets: effectiveStage4Inputs.nonOperatingAssetAdjustment || 0,
  };

  // 3. Bagian 4A — Compute Full DCF Model (FCFF & FCFE)
  const dcfModel = calculateFullValuationModel(
    incomeScenario,
    balanceScenario,
    discountConfig,
    terminalConfig,
    capitalConfig,
    project.metadata.companyName,
    {
      valuationYear: macroBenchmark.valuationYear,
      macroGdpPct: macroBenchmark.valuationMacro.gdpGrowthNationalPct,
      macroInflationPct: macroBenchmark.valuationMacro.inflationPct,
    }
  );

  const activeDcfSummary =
    resolvedConfig.activeMethod === 'FCFE' ? dcfModel.fcfeValuation : dcfModel.fcffValuation;
  const activeSensitivity =
    resolvedConfig.activeMethod === 'FCFE'
      ? dcfModel.sensitivityMatrixFCFE
      : dcfModel.sensitivityMatrixFCFF;

  // 4. Bagian 4A — Compute NTAV (Pendekatan Aset Basis T-1)
  const ntavDetails = calculateNtavDetails({
    proFormaBalanceSheet,
    computedNeracaYears,
    navAssetAdjustment: resolvedConfig.navAssetAdjustment,
    navLiabilityAdjustment: resolvedConfig.navLiabilityAdjustment,
    totalShares,
  });

  // 5. Bagian 4A — Compute Market Multiples & Optional Multi-Method Reconciliation
  const latestMetric = historicalMetrics[historicalMetrics.length - 1];
  const baseT0Bal = balanceScenario.baseYearData;
  const bookEquityLatest = baseT0Bal?.totalEkuitas ?? latestMetric?.totalEkuitas ?? 0;
  const latestNetIncome = Math.max(0, baseT0Bal?.netIncome ?? latestMetric?.labaBersih ?? 0);
  const latestEbitda = Math.max(0, latestMetric?.ebitda ?? 0);
  const netDebt = activeDcfSummary.netDebt;

  const multiplesPerValue = Math.round(latestNetIncome * effectiveStage4Inputs.peerPerMultiple);
  const multiplesPbvValue = Math.round(
    Math.max(0, bookEquityLatest) * effectiveStage4Inputs.peerPbvMultiple
  );
  const multiplesEvEbitdaEquityValue = Math.round(
    Math.max(0, latestEbitda * effectiveStage4Inputs.peerEvEbitdaMultiple - netDebt)
  );
  const validMultiples = [
    multiplesPerValue,
    multiplesPbvValue,
    multiplesEvEbitdaEquityValue,
  ].filter((v) => v > 0);
  const multiplesBlendedEquityValue =
    validMultiples.length > 0
      ? Math.round(validMultiples.reduce((a, b) => a + b, 0) / validMultiples.length)
      : 0;

  const wDcf = Math.max(0, effectiveStage4Inputs.weightDcfPct);
  const wMult = Math.max(0, effectiveStage4Inputs.weightMultiplesPct);
  const wNav = Math.max(0, effectiveStage4Inputs.weightNavPct);
  const wSum = wDcf + wMult + wNav;
  const normDcf = wSum > 0 ? wDcf / wSum : 0.5;
  const normMult = wSum > 0 ? wMult / wSum : 0.35;
  const normNav = wSum > 0 ? wNav / wSum : 0.15;

  const reconciledEquityValue = Math.round(
    activeDcfSummary.indicativeEquityValue * normDcf +
      multiplesBlendedEquityValue * normMult +
      ntavDetails.navFairEquity100Pct * normNav
  );

  const multiMethodDetails: MultiMethodComparisonDetails = {
    dcfEquityValue: activeDcfSummary.indicativeEquityValue,
    multiplesPerValue,
    multiplesPbvValue,
    multiplesEvEbitdaEquityValue,
    multiplesBlendedEquityValue,
    ntavEquityValue: ntavDetails.navFairEquity100Pct,
    weightDcfPct: wDcf,
    weightMultiplesPct: wMult,
    weightNavPct: wNav,
    reconciledEquityValue,
  };

  let baseIndicatedEquity100Pct = activeDcfSummary.indicativeEquityValue;
  let baseApproachLabel = `Pendekatan Pendapatan — DCF ${resolvedConfig.activeMethod} (${resolvedConfig.activeScenario})`;
  if (resolvedConfig.activeApproachMode === 'ntav') {
    baseIndicatedEquity100Pct = ntavDetails.navFairEquity100Pct;
    baseApproachLabel = `Pendekatan Aset — Net Tangible Asset Value (NTAV Basis T-1 ${ntavDetails.t0Year})`;
  } else if (resolvedConfig.activeApproachMode === 'reconciled') {
    baseIndicatedEquity100Pct = reconciledEquityValue;
    baseApproachLabel = `Rekonsiliasi Multi-Metode (DCF ${resolvedConfig.activeMethod} ${wDcf}% · Multiples ${wMult}% · NTAV ${wNav}%)`;
  }

  // 6. Bagian 4B — DLOC & DLOM Profile Synced from Identitas Wajib Pajak
  const rawSharesTransferred = Math.max(
    0,
    project.stage5.inputs.sharesTransferred ?? project.metadata.sharesOwnedOrTransferred ?? 0
  );
  const sharesTransferred =
    totalShares > 0 ? Math.min(totalShares, rawSharesTransferred) : rawSharesTransferred;
  const ownershipPct = totalShares > 0 ? (sharesTransferred / totalShares) * 100 : 0;
  const isMinority = ownershipPct < 50;

  const effectiveJenisPerusahaan: JenisPerusahaan =
    resolvedConfig.jenisPerusahaanOverride ??
    (project.metadata.legalEntityType === 'PT Tbk' ? 'Terbuka (Tbk)' : 'Non Terbuka (Ttp)');
  const effectiveSahamYangDinilai: SahamYangDinilai =
    resolvedConfig.sahamYangDinilaiOverride ?? (isMinority ? 'Minoritas' : 'Mayoritas');
  const validPengendalian = getValidPengendalianOptions(effectiveSahamYangDinilai);
  const effectivePengendalian: PengendalianSaham = validPengendalian.includes(
    resolvedConfig.pengendalian
  )
    ? resolvedConfig.pengendalian
    : validPengendalian[0];

  const activeBenchmark = lookupDlomBenchmark(
    effectiveJenisPerusahaan,
    effectiveSahamYangDinilai,
    effectivePengendalian
  );

  const dlocResult = calculateDlocModel(
    resolvedConfig.dlocFactors,
    activeBenchmark,
    resolvedConfig.isCustomDlocRange ? resolvedConfig.customDlocMin : undefined,
    resolvedConfig.isCustomDlocRange ? resolvedConfig.customDlocMax : undefined
  );

  const dlomResult = calculateDlomModel(
    resolvedConfig.dlomFactors,
    activeBenchmark,
    resolvedConfig.isCustomDlomRange ? resolvedConfig.customDlomMin : undefined,
    resolvedConfig.isCustomDlomRange ? resolvedConfig.customDlomMax : undefined
  );

  const effectiveDlocPct = resolvedConfig.useManualDiscountOverride
    ? resolvedConfig.manualDlocPct
    : dlocResult.nilaiDlocFinalPct;
  const effectiveDlomPct = resolvedConfig.useManualDiscountOverride
    ? resolvedConfig.manualDlomPct
    : dlomResult.nilaiDlomFinalPct;

  // Apply DLOC automatically if minority (<50%) or if explicitly overridden by user
  const effectiveApplyDloc =
    resolvedConfig.applyDlocOverride !== undefined
      ? resolvedConfig.applyDlocOverride
      : effectiveSahamYangDinilai === 'Minoritas' || effectivePengendalian === 'Tidak Mengendalikan';

  // Safety Floor Value per share from Basis T-1 Book Equity (SPT)
  const floorValuePerShare =
    totalShares > 0
      ? bookEquityLatest > 0
        ? Math.round(bookEquityLatest / totalShares)
        : baseT0Bal?.modalSaham && baseT0Bal.modalSaham > 0
          ? Math.round(baseT0Bal.modalSaham / totalShares)
          : parValuePerShare > 0
            ? parValuePerShare
            : 0
      : 0;

  // 7. Bagian 4B — Waterfall Calculation (4A Base -> DLOC -> DLOM -> Per Share & Porsi Dialihkan)
  const waterfall = calculateWaterfallValuation({
    indicativeEquityValue100Pct: baseIndicatedEquity100Pct,
    dlocPct: effectiveDlocPct,
    dlomPct: effectiveDlomPct,
    applyDloc: effectiveApplyDloc,
    applyDlom: resolvedConfig.applyDlom,
    isMinority: effectiveSahamYangDinilai === 'Minoritas',
    totalShares,
    sharesTransferred,
    ownershipPct,
    floorValuePerShare,
    companyName: project.metadata.companyName,
    baseApproachLabel,
    dlocScore: resolvedConfig.useManualDiscountOverride ? undefined : dlocResult.totalScore,
    dlomScore: resolvedConfig.useManualDiscountOverride ? undefined : dlomResult.totalScore,
  });

  // 8. Build unified ValuationResult consumed seamlessly by Stage 5 & Stage 6
  const bookValuePerShare = totalShares > 0 ? bookEquityLatest / totalShares : 0;
  const priceToBookRatio =
    bookEquityLatest > 0 ? waterfall.step3FinalFairValueOfEquity / bookEquityLatest : 0;

  const legacySensitivity = activeSensitivity.discountRates.map((r, rIdx) => ({
    waccPct: r,
    valuesByGrowth: activeSensitivity.growthRates.map((g, gIdx) => ({
      terminalGrowthPct: g,
      equityValue: activeSensitivity.cells[rIdx]?.[gIdx]?.indicativeEquityValue ?? 0,
    })),
  }));

  const valuationResult: ValuationResult = {
    costOfEquityPct: dcfModel.waccBreakdown.costOfEquityKe,
    costOfDebtAfterTaxPct: dcfModel.waccBreakdown.costOfDebtAfterTaxKd,
    waccPct: dcfModel.waccBreakdown.wacc,
    pvExplicitFcff: activeDcfSummary.sumPvFCF,
    terminalValue: activeDcfSummary.terminalValueNominal,
    pvTerminalValue: activeDcfSummary.pvTerminalValue,
    dcfEnterpriseValue: activeDcfSummary.enterpriseValue,
    netDebt: activeDcfSummary.netDebt,
    dcfEquityValue: activeDcfSummary.indicativeEquityValue,
    multiplesPerValue,
    multiplesPbvValue,
    multiplesEvEbitdaEquityValue,
    multiplesBlendedEquityValue,
    bookEquityLatest,
    adjustedNavEquityValue: ntavDetails.navFairEquity100Pct,
    indicatedEquityBeforeAdj: waterfall.step1BaseEquity100Pct,
    controlAdjustmentAmount: -waterfall.step2DlocDiscountRp,
    dlomAdjustmentAmount: -waterfall.step3DlomDiscountRp,
    finalFairMarketValueEquity: waterfall.step3FinalFairValueOfEquity,
    fairValuePerShare: waterfall.step4ValuePerSharePostDiscounts,
    totalIssuedShares: totalShares,
    parValuePerShare,
    bookValuePerShare,
    priceToBookRatio,
    sharesTransferred,
    ownershipTransferredPct: ownershipPct,
    fairValueTransferredPortion: waterfall.step4TransferredSharesValue,
    sensitivityMatrix: legacySensitivity,
    // Extended Stage 4A/4B telemetry fields
    activeApproachMode: resolvedConfig.activeApproachMode,
    activeDcfMethod: resolvedConfig.activeMethod,
    activeScenario: resolvedConfig.activeScenario,
    terminalValuePctOfTotal: activeDcfSummary.terminalValuePctOfTotal,
    dlocPctApplied: waterfall.step2DlocPctApplied,
    dlomPctApplied: waterfall.step3DlomPctApplied,
    marketableMinorityValue: waterfall.step2MarketableMinorityValue,
    totalEffectiveDiscountPct: waterfall.totalEffectiveDiscountPct,
    isFloorSptActive: waterfall.isFloorSptActive,
    floorValuePerShare: waterfall.floorValuePerShare,
  };

  const bundle: Stage4ComputedBundle = {
    resolvedConfig,
    isPassiveZeroSales,
    dcfModel,
    activeDcfSummary,
    activeSensitivity,
    ntavDetails,
    multiMethodDetails,
    baseIndicatedEquity100Pct,
    baseApproachLabel,
    effectiveJenisPerusahaan,
    effectiveSahamYangDinilai,
    effectivePengendalian,
    activeBenchmark,
    dlocResult,
    dlomResult,
    effectiveDlocPct,
    effectiveDlomPct,
    effectiveApplyDloc,
    waterfall,
  };

  return { bundle, valuationResult };
}

function formatRp(val: number): string {
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Math.round(val));
}

/**
 * Menghasilkan tabel Markdown Ringkasan Valuasi DCF
 */
export function generateValuationMarkdownTable(model: FullValuationModelResult): string {
  const cf = model.cashFlowYears;
  const fcff = model.fcffValuation;
  const fcfe = model.fcfeValuation;

  const headers = ['Komponen Arus Kas (Rp)', ...cf.map((y) => y.label)];
  const divider = headers.map(() => '---');

  const rows: string[][] = [
    ['Penjualan Bersih (Revenue)', ...cf.map((y) => formatRp(y.revenue))],
    ['Laba Usaha (EBIT)', ...cf.map((y) => formatRp(y.ebit))],
    ['Pendapatan / (Beban) Lain-lain', ...cf.map((y) => formatRp(y.otherIncome ?? 0))],
    ['Laba Sebelum Pajak (EBT)', ...cf.map((y) => formatRp(y.ebt ?? y.ebit))],
    ['Beban PPh Badan', ...cf.map((y) => `(${formatRp(y.corporateTaxExpense ?? 0)})`)],
    ['**Laba Bersih Setelah Pajak (EAT)**', ...cf.map((y) => `**${formatRp(y.netIncome)}**`)],
    ['NOPAT (EAT + Bunga Setelah Pajak)', ...cf.map((y) => formatRp(y.nopat))],
    ['Penyusutan & Amortisasi (+)', ...cf.map((y) => formatRp(y.depreciation))],
    ['Belanja Modal (Capex) (-)', ...cf.map((y) => `(${formatRp(y.capex)})`)],
    [
      'Perubahan NWC (Δ NWC) (-)',
      ...cf.map((y) => (y.deltaNWC >= 0 ? `(${formatRp(y.deltaNWC)})` : `+${formatRp(-y.deltaNWC)}`)),
    ],
    ['**Free Cash Flow to Firm (FCFF)**', ...cf.map((y) => `**${formatRp(y.fcff)}**`)],
    [`Faktor Diskonto WACC (${model.waccBreakdown.wacc}%)`, ...cf.map((y) => y.discountFactorWACC.toFixed(4))],
    ['**Present Value of FCFF**', ...cf.map((y) => `**${formatRp(y.pvFCFF)}**`)],
    ['---', ...cf.map(() => '---')],
    ['Laba Bersih Setelah Pajak (EAT)', ...cf.map((y) => formatRp(y.netIncome))],
    ['Perubahan Bersih Utang (Net Borrowing)', ...cf.map((y) => formatRp(y.netBorrowing))],
    ['**Free Cash Flow to Equity (FCFE)**', ...cf.map((y) => `**${formatRp(y.fcfe)}**`)],
    [`Faktor Diskonto Ke (${model.waccBreakdown.costOfEquityKe}%)`, ...cf.map((y) => y.discountFactorKe.toFixed(4))],
    ['**Present Value of FCFE**', ...cf.map((y) => `**${formatRp(y.pvFCFE)}**`)],
  ];

  let md = `### Laporan Ringkasan Valuasi Saham Metode DCF (Discounted Cash Flow)\n`;
  md += `**Entitas:** ${model.companyName} | **Basis T-1:** ${model.baseYear} | **Tahun Penilaian T:** ${model.valuationYear} | **Skenario:** ${model.scenarioName}\n\n`;
  md += `#### 1. Proyeksi Arus Kas Bebas (FCFF & FCFE)\n`;
  md += `| ${headers.join(' | ')} |\n`;
  md += `| ${divider.join(' | ')} |\n`;
  rows.forEach((r) => {
    md += `| ${r.join(' | ')} |\n`;
  });

  md += `\n#### 2. Rekapitulasi Indikasi Nilai Dasar Ekuitas (Sebelum DLOC & DLOM)\n`;
  md += `| Komponen Valuasi | Metode FCFF (Enterprise) | Metode FCFE (Ekuitas Langsung) |\n`;
  md += `| :--- | :---: | :---: |\n`;
  md += `| Tingkat Diskonto | WACC = ${model.waccBreakdown.wacc}% | Ke = ${model.waccBreakdown.costOfEquityKe}% |\n`;
  md += `| Total PV Arus Kas 5 Tahun | Rp ${formatRp(fcff.sumPvFCF)} | Rp ${formatRp(fcfe.sumPvFCF)} |\n`;
  md += `| Pertumbuhan Terminal (g) | ${model.terminalValueConfig.longTermGrowthRateG}% | ${model.terminalValueConfig.longTermGrowthRateG}% |\n`;
  md += `| Nilai Terminal Nominal | Rp ${formatRp(fcff.terminalValueNominal)} | Rp ${formatRp(fcfe.terminalValueNominal)} |\n`;
  md += `| PV Nilai Terminal | Rp ${formatRp(fcff.pvTerminalValue)} | Rp ${formatRp(fcfe.pvTerminalValue)} |\n`;
  md += `| **Enterprise Value (EV)** | **Rp ${formatRp(fcff.enterpriseValue)}** | **Rp ${formatRp(fcfe.enterpriseValue)}** |\n`;
  md += `| (+) Kas & Setara Kas (T-1) | Rp ${formatRp(fcff.cashAndEquivalents)} | Termasuk di FCFE |\n`;
  md += `| (-) Total Utang Berbunga (T-1) | (Rp ${formatRp(fcff.totalInterestBearingDebt)}) | Termasuk di FCFE |\n`;
  md += `| **Indikasi Nilai Ekuitas 100%** | **Rp ${formatRp(fcff.indicativeEquityValue)}** | **Rp ${formatRp(fcfe.indicativeEquityValue)}** |\n`;
  md += `| Jumlah Saham Beredar | ${formatRp(fcff.totalShares)} Lembar | ${formatRp(fcfe.totalShares)} Lembar |\n`;
  md += `| **Indikasi Nilai per Lembar (Pra-Diskon)** | **Rp ${formatRp(fcff.valuePerShare)}** | **Rp ${formatRp(fcfe.valuePerShare)}** |\n`;
  return md;
}

/**
 * Menghasilkan data TSV untuk Microsoft Excel
 */
export function generateValuationTSV(model: FullValuationModelResult): string {
  const cf = model.cashFlowYears;
  const fcff = model.fcffValuation;

  const header = ['Komponen Valuasi DCF', ...cf.map((y) => y.label)].join('\t');
  const lines = [
    header,
    ['Penjualan Bersih', ...cf.map((y) => y.revenue)].join('\t'),
    ['Laba Usaha (EBIT)', ...cf.map((y) => y.ebit)].join('\t'),
    ['Pendapatan / (Beban) Lain-lain', ...cf.map((y) => y.otherIncome ?? 0)].join('\t'),
    ['Laba Sebelum Pajak (EBT)', ...cf.map((y) => y.ebt ?? y.ebit)].join('\t'),
    ['Beban PPh Badan', ...cf.map((y) => y.corporateTaxExpense ?? 0)].join('\t'),
    ['Laba Bersih Setelah Pajak (EAT)', ...cf.map((y) => y.netIncome)].join('\t'),
    ['NOPAT', ...cf.map((y) => y.nopat)].join('\t'),
    ['Penyusutan', ...cf.map((y) => y.depreciation)].join('\t'),
    ['Capex', ...cf.map((y) => y.capex)].join('\t'),
    ['Delta NWC', ...cf.map((y) => y.deltaNWC)].join('\t'),
    ['FCFF', ...cf.map((y) => y.fcff)].join('\t'),
    ['PV of FCFF', ...cf.map((y) => y.pvFCFF)].join('\t'),
    ['FCFE', ...cf.map((y) => y.fcfe)].join('\t'),
    ['PV of FCFE', ...cf.map((y) => y.pvFCFE)].join('\t'),
    ['', ...cf.map(() => '')].join('\t'),
    ['Ringkasan Valuasi FCFF', 'Nilai (Rp)'].join('\t'),
    ['Cumulative PV of FCFF', fcff.sumPvFCF].join('\t'),
    ['Terminal Value Nominal', fcff.terminalValueNominal].join('\t'),
    ['PV of Terminal Value', fcff.pvTerminalValue].join('\t'),
    ['Enterprise Value', fcff.enterpriseValue].join('\t'),
    ['Kas dan Setara Kas (T-1)', fcff.cashAndEquivalents].join('\t'),
    ['Total Utang Berbunga (T-1)', fcff.totalInterestBearingDebt].join('\t'),
    ['Indikasi Nilai Ekuitas 100% (Pra-Diskon)', fcff.indicativeEquityValue].join('\t'),
    ['Jumlah Lembar Saham', fcff.totalShares].join('\t'),
    ['Indikasi Nilai per Lembar (Pra-Diskon)', fcff.valuePerShare].join('\t'),
  ];

  return lines.join('\n');
}

/**
 * Menghasilkan tabel Markdown Ringkasan Waterfall (4B)
 */
export function generateWaterfallMarkdownTable(
  waterfall: WaterfallValuationResult,
  companyName: string
): string {
  let md = `### Rekapitulasi Waterfall Penyesuaian DLOC & DLOM (SPI 330 & PMK 79/2023)\n`;
  md += `**Objek Penilaian:** ${companyName} | **Porsi Dialihkan:** ${formatRp(waterfall.sharesTransferred)} dari ${formatRp(waterfall.totalShares)} lembar (${waterfall.ownershipPct.toFixed(2)}%)\n\n`;
  md += `| Tahap | Komponen Penyesuaian | Tarif / Basis | Nominal (Rp) |\n`;
  md += `|:---:|:---|:---:|---:|\n`;
  md += `| 1 | Indikasi Nilai Ekuitas 100% (Sebelum Diskon) | 100% | Rp ${formatRp(waterfall.step1BaseEquity100Pct)} |\n`;
  md += `| 2 | (-) Potongan DLOC (Lack of Control) | ${waterfall.step2DlocPctApplied.toFixed(2)}% | (Rp ${formatRp(waterfall.step2DlocDiscountRp)}) |\n`;
  md += `| — | **Marketable Minority Value (Pasca-DLOC)** | — | **Rp ${formatRp(waterfall.step2MarketableMinorityValue)}** |\n`;
  md += `| 3 | (-) Potongan DLOM (Lack of Marketability) | ${waterfall.step3DlomPctApplied.toFixed(2)}% | (Rp ${formatRp(waterfall.step3DlomDiscountRp)}) |\n`;
  md += `| 4 | **Nilai Pasar Wajar Ekuitas 100% (FMV)** | Efektif −${waterfall.totalEffectiveDiscountPct.toFixed(2)}% | **Rp ${formatRp(waterfall.step3FinalFairValueOfEquity)}** |\n`;
  md += `| — | **Nilai Wajar per Lembar Saham** | ${formatRp(waterfall.totalShares)} lbr | **Rp ${formatRp(waterfall.step4ValuePerSharePostDiscounts)}** |\n`;
  md += `| — | **Total Nilai Wajar Porsi Saham Dialihkan** | ${waterfall.ownershipPct.toFixed(2)}% | **Rp ${formatRp(waterfall.step4TransferredSharesValue)}** |\n\n`;
  md += `**Catatan Audit Trail:** ${waterfall.taxAuditNarrative}\n`;
  return md;
}
