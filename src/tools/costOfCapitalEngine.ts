import {
  ComputedYearMetrics,
  CostOfCapitalActiveMethod,
  CostOfCapitalConfig,
  HistoricalYearRecord,
  ProjectionAssumptions,
  ValuationInputs,
} from '../types/valuation';
import { calculateHamadaReleveredBeta } from '../data/damodaranData';
import { MacroBenchmarkComparison } from './macroKluRegistry';
import {
  computeDiskontoMichael,
  DiskontoMichaelResult,
} from './diskontoMichaelEngine';

export interface Stage2ComparisonRow {
  id: string;
  group: 'beta' | 'cost_of_capital' | 'growth_margin';
  indicator: string;
  objectValueLabel: string;
  externalBenchmarkLabel: string;
  spreadLabel: string;
  status: 'favorable' | 'neutral' | 'caution';
  interpretation: string;
}

export interface Stage2BizvalBaselineSummary {
  appliedUnleveredBeta: number;
  appliedDebtToEquityPct: number;
  appliedLeveredBeta: number;
  riskFreeRatePct: number;
  costOfEquityPct: number;
  costOfDebtPreTaxPct: number;
  costOfDebtAfterTaxPct: number;
  waccPct: number;
  suggestedStartGrowthPct: number;
  suggestedTerminalGrowthPct: number;
}

export interface Stage2CostOfCapitalResult {
  activeMethod: CostOfCapitalActiveMethod;
  activeMethodLabel: string;
  valuationYear: number;
  referenceYear: number; // T-1
  hasHistoricalTMinus1Data: boolean;
  historicalBaseYearUsed: number | null;
  // Capital Structure T-1 (from Lampiran 8A)
  interestBearingDebtTMinus1: number;
  totalLiabilitiesTMinus1: number;
  totalEquityTMinus1: number;
  interestExpenseTMinus1: number;
  historicalDebtToEquityPct: number; // Interest-bearing D/E (%)
  accountingDerRatio: number; // Total Liabilities / Equity (PMK 169 check)
  pmk169Compliant: boolean;
  historicalWdPct: number;
  historicalWePct: number;
  capitalStructureSource: 'historical_t_minus_1' | 'manual';
  appliedDebtToEquityPct: number;
  appliedWdPct: number;
  appliedWePct: number;
  // Beta (Hamada)
  damodaranUnleveredBeta: number;
  damodaranRawBeta: number;
  damodaranDeRatioPct: number;
  appliedUnleveredBeta: number;
  corporateTaxRatePct: number;
  computedReleveredBeta: number;
  appliedLeveredBeta: number;
  hamadaFormulaString: string;
  isBetaOverridden: boolean;
  // Cost of Equity (CAPM)
  riskFreeRatePct: number;
  erpBasis: 'rating' | 'cds';
  equityRiskPremiumPct: number;
  countryRiskPremiumPct: number;
  sizePremiumPct: number;
  specificCompanyRiskPct: number;
  costOfEquityPct: number;
  equitySpreadOverRfPct: number;
  // Cost of Debt (Kd)
  kdSource: 'seki_ki' | 'seki_kmk' | 'implied_8a' | 'manual';
  impliedKdPreTaxFrom8APct: number | null;
  sekiKiRatePct: number;
  sekiKmkRatePct: number;
  costOfDebtPreTaxPct: number;
  taxShieldBenefitPct: number;
  costOfDebtAfterTaxPct: number;
  taxShieldNote: string;
  // WACC
  waccPct: number;
  waccSpreadOverRfPct: number;
  // Shared Sync Flag
  autoSyncToStages3And4: boolean;
  // Structured Comparison Rows (Object vs External T-1)
  comparisonRows: Stage2ComparisonRow[];
  // Quantitative Bridge Recommendations for Stage 3 & Stage 4
  stage3And4Recommendations: {
    suggestedStartGrowthPct: number;
    suggestedTerminalGrowthPct: number;
    suggestedInterestRatePct: number;
    suggestedWaccPct: number;
    suggestedKePct: number;
    notes: string[];
  };
  // Always-available baseline Bizval & Diskonto Michael snapshots for side-by-side comparison
  bizvalSummary: Stage2BizvalBaselineSummary;
  diskontoMichael: DiskontoMichaelResult;
}

export function getDefaultCostOfCapitalConfig(
  fallbackSizePremiumPct = 2.25,
  fallbackSpecificRiskPct = 1.5
): CostOfCapitalConfig {
  return {
    activeMethod: 'bizval',
    erpBasis: 'rating',
    kdSource: 'seki_ki',
    capitalStructureSource: 'historical_t_minus_1',
    sizePremiumPct: fallbackSizePremiumPct,
    specificCompanyRiskPct: fallbackSpecificRiskPct,
    autoSyncToStages3And4: true,
  };
}

/**
 * Deterministic Stage 2 Cost of Capital (Re-levered Beta Hamada, CAPM Ke, Kd After-Tax, WACC)
 * and External Benchmarking Engine — strictly anchored on Basis T-1.
 */
export function computeStage2CostOfCapital(params: {
  macroBenchmark: MacroBenchmarkComparison;
  historicalYears: HistoricalYearRecord[];
  historicalMetrics: ComputedYearMetrics[];
  config?: CostOfCapitalConfig;
  fallbackTaxRatePct: number;
  fallbackSizePremiumPct: number;
  fallbackSpecificRiskPct: number;
  fallbackTargetDebtWeightPct: number;
}): Stage2CostOfCapitalResult {
  const {
    macroBenchmark,
    historicalYears,
    historicalMetrics,
    config,
    fallbackTaxRatePct,
    fallbackSizePremiumPct,
    fallbackSpecificRiskPct,
    fallbackTargetDebtWeightPct,
  } = params;

  const refYear = macroBenchmark.macroReferenceYear;
  const valYear = macroBenchmark.valuationYear;
  const cfg: CostOfCapitalConfig = {
    ...getDefaultCostOfCapitalConfig(fallbackSizePremiumPct, fallbackSpecificRiskPct),
    ...(config ?? {}),
  };

  // Pick Lampiran 8A base record strictly <= T-1 (prefer exact match T-1)
  const eligibleMetrics = historicalMetrics.filter((m) => m.year <= refYear);
  const baseMetric =
    eligibleMetrics.find((m) => m.year === refYear) ??
    eligibleMetrics[eligibleMetrics.length - 1] ??
    historicalMetrics[historicalMetrics.length - 1] ??
    null;

  const baseHist =
    baseMetric !== null
      ? historicalYears.find((y) => y.year === baseMetric.year) ?? null
      : null;

  const hasHistoricalTMinus1Data = Boolean(baseMetric && baseHist);
  const historicalBaseYearUsed = baseMetric?.year ?? null;

  // Capital Structure T-1
  const interestBearingDebtTMinus1 = baseMetric?.totalUtangBerbunga ?? 0;
  const totalLiabilitiesTMinus1 = baseMetric?.totalLiabilitas ?? 0;
  const totalEquityTMinus1 = baseMetric?.totalEkuitas ?? 0;
  const interestExpenseTMinus1 = baseHist?.incomeStatement.bebanBunga ?? 0;

  const historicalDebtToEquityPct =
    totalEquityTMinus1 > 0
      ? Number(((interestBearingDebtTMinus1 / totalEquityTMinus1) * 100).toFixed(2))
      : 0;

  const accountingDerRatio =
    totalEquityTMinus1 > 0
      ? Number((totalLiabilitiesTMinus1 / totalEquityTMinus1).toFixed(2))
      : 0;

  const pmk169Compliant = accountingDerRatio <= 4.0;

  const totalCapitalHist = Math.max(0, interestBearingDebtTMinus1) + Math.max(0, totalEquityTMinus1);
  const historicalWdPct =
    hasHistoricalTMinus1Data && totalCapitalHist > 0
      ? Number(((Math.max(0, interestBearingDebtTMinus1) / totalCapitalHist) * 100).toFixed(2))
      : Number(Math.max(0, Math.min(90, fallbackTargetDebtWeightPct)).toFixed(2));
  const historicalWePct = Number((100 - historicalWdPct).toFixed(2));

  // Determine applied Wd / We & D/E%
  const useManualCap = cfg.capitalStructureSource === 'manual' || !hasHistoricalTMinus1Data;
  const appliedWdPct = useManualCap
    ? Number(
        Math.max(
          0,
          Math.min(90, cfg.debtWeightOverridePct ?? (hasHistoricalTMinus1Data ? historicalWdPct : fallbackTargetDebtWeightPct))
        ).toFixed(2)
      )
    : historicalWdPct;
  const appliedWePct = Number((100 - appliedWdPct).toFixed(2));
  const appliedDebtToEquityPct =
    useManualCap
      ? appliedWePct > 0
        ? Number(((appliedWdPct / appliedWePct) * 100).toFixed(2))
        : 0
      : historicalDebtToEquityPct;

  // Corporate Tax Rate (default UU HPP 22% or user override)
  const corporateTaxRatePct = Number(
    Math.max(0, Math.min(50, cfg.corporateTaxRatePct ?? fallbackTaxRatePct ?? 22.0)).toFixed(2)
  );

  // Beta (Hamada Re-levering from Damodaran T-1 Unlevered Beta)
  const damodaranUnleveredBeta = Number(
    (
      macroBenchmark.damodaranBeta?.unleveredBetaCash ??
      macroBenchmark.damodaranBeta?.unleveredBeta ??
      macroBenchmark.klu.unleveredBeta
    ).toFixed(2)
  );
  const damodaranRawBeta = Number(
    (macroBenchmark.damodaranBeta?.beta ?? damodaranUnleveredBeta).toFixed(2)
  );
  const damodaranDeRatioPct = Number((macroBenchmark.damodaranBeta?.deRatio ?? 0).toFixed(2));

  const appliedUnleveredBeta = Number(
    Math.max(0.1, cfg.unleveredBetaOverride ?? damodaranUnleveredBeta).toFixed(2)
  );

  const hamada = calculateHamadaReleveredBeta(
    appliedUnleveredBeta,
    appliedDebtToEquityPct,
    corporateTaxRatePct
  );
  const computedReleveredBeta = hamada.releveredBeta;
  const isBetaOverridden =
    typeof cfg.betaLeveredOverride === 'number' && !Number.isNaN(cfg.betaLeveredOverride);
  const appliedLeveredBeta = isBetaOverridden
    ? Number(Math.max(0.1, cfg.betaLeveredOverride!).toFixed(2))
    : computedReleveredBeta;

  // Cost of Equity (CAPM)
  const riskFreeRatePct = Number(
    (cfg.riskFreeRateOverridePct ?? macroBenchmark.valuationMacro.govtBond10YPct).toFixed(2)
  );
  const erpBasis = cfg.erpBasis ?? 'rating';
  const benchmarkErpPct =
    erpBasis === 'cds' ? macroBenchmark.damodaranErpCdsPct : macroBenchmark.damodaranErpRatingPct;
  const equityRiskPremiumPct = Number((cfg.erpOverridePct ?? benchmarkErpPct).toFixed(2));
  const countryRiskPremiumPct = Number(macroBenchmark.damodaranCrpRatingPct.toFixed(2));
  const sizePremiumPct = Number(Math.max(0, cfg.sizePremiumPct ?? fallbackSizePremiumPct).toFixed(2));
  const specificCompanyRiskPct = Number(
    Math.max(0, cfg.specificCompanyRiskPct ?? fallbackSpecificRiskPct).toFixed(2)
  );

  const costOfEquityPct = Number(
    (
      riskFreeRatePct +
      appliedLeveredBeta * equityRiskPremiumPct +
      sizePremiumPct +
      specificCompanyRiskPct
    ).toFixed(2)
  );
  const equitySpreadOverRfPct = Number((costOfEquityPct - riskFreeRatePct).toFixed(2));

  // Cost of Debt (Kd Pre-Tax & After-Tax)
  const sekiKiRatePct = Number(macroBenchmark.sekiLendingRateKiPct.toFixed(2));
  const sekiKmkRatePct = Number(macroBenchmark.sekiLendingRateKmkPct.toFixed(2));
  const impliedKdPreTaxFrom8APct =
    interestBearingDebtTMinus1 > 0 && interestExpenseTMinus1 > 0
      ? Number(((interestExpenseTMinus1 / interestBearingDebtTMinus1) * 100).toFixed(2))
      : null;

  let kdSource = cfg.kdSource ?? 'seki_ki';
  let costOfDebtPreTaxPct = sekiKiRatePct;
  if (kdSource === 'manual' && typeof cfg.kdPreTaxOverridePct === 'number') {
    costOfDebtPreTaxPct = Number(Math.max(0, cfg.kdPreTaxOverridePct).toFixed(2));
  } else if (kdSource === 'seki_kmk') {
    costOfDebtPreTaxPct = sekiKmkRatePct;
  } else if (kdSource === 'implied_8a') {
    if (impliedKdPreTaxFrom8APct !== null) {
      costOfDebtPreTaxPct = impliedKdPreTaxFrom8APct;
    } else {
      // Graceful fallback to SEKI KI if 8A has no interest expense / interest-bearing debt
      kdSource = 'seki_ki';
      costOfDebtPreTaxPct = sekiKiRatePct;
    }
  } else if (typeof cfg.kdPreTaxOverridePct === 'number' && kdSource === 'seki_ki') {
    costOfDebtPreTaxPct = sekiKiRatePct;
  }

  const taxRateDec = corporateTaxRatePct / 100;
  const taxShieldBenefitPct = Number((costOfDebtPreTaxPct * taxRateDec).toFixed(2));
  const costOfDebtAfterTaxPct = Number((costOfDebtPreTaxPct * (1 - taxRateDec)).toFixed(2));

  const taxShieldNote = pmk169Compliant
    ? `Sesuai Pasal 6 ayat (1) huruf a UU PPh dan PMK 169/PMK.010/2015, DER akuntansi T-1 (${accountingDerRatio.toFixed(2)}x ≤ batas 4,00x) sehingga biaya bunga dapat dikurangkan penuh (perisai pajak ${taxShieldBenefitPct.toFixed(2)}%, Kd setelah pajak ${costOfDebtAfterTaxPct.toFixed(2)}%).`
    : `Peringatan PMK 169/PMK.010/2015: DER akuntansi T-1 (${accountingDerRatio.toFixed(2)}x) melebihi ambang batas 4,00x. Sebagian biaya bunga berpotensi dikoreksi positif secara fiskal sehingga perisai pajak (tax shield) perlu ditelaah lebih lanjut.`;

  // WACC
  const wdDec = appliedWdPct / 100;
  const weDec = appliedWePct / 100;
  const waccPct = Number((weDec * costOfEquityPct + wdDec * costOfDebtAfterTaxPct).toFixed(2));
  const waccSpreadOverRfPct = Number((waccPct - riskFreeRatePct).toFixed(2));

  // Build Structured Comparison Table (Object vs External T-1)
  const betaDiffVsRaw = Number((appliedLeveredBeta - damodaranRawBeta).toFixed(2));
  const deDiffVsIndustry = Number((appliedDebtToEquityPct - damodaranDeRatioPct).toFixed(1));
  const kdSpreadVsSekiKi = Number((costOfDebtPreTaxPct - sekiKiRatePct).toFixed(2));
  const kdSpreadVsBiRate = Number(
    (costOfDebtPreTaxPct - macroBenchmark.valuationMacro.biRatePct).toFixed(2)
  );
  const latestRevGrowth = baseMetric?.revenueGrowthPct ?? null;
  const objGrowthRef = macroBenchmark.companyRevenueCagrPct ?? latestRevGrowth;
  const sekiSectorGrowth = macroBenchmark.valuationMacro.sectorGrowthPct;
  const nationalGdpGrowth = macroBenchmark.valuationMacro.gdpGrowthNationalPct;
  const growthVsSekiSpread =
    objGrowthRef !== null ? Number((objGrowthRef - sekiSectorGrowth).toFixed(2)) : null;

  const objGrossMargin = baseMetric?.grossMarginPct ?? macroBenchmark.avgCompanyGrossMarginPct;
  const objEbitdaMargin = baseMetric?.ebitdaMarginPct ?? macroBenchmark.avgCompanyEbitdaMarginPct;
  const objRoe = baseMetric?.roePct ?? null;
  const roeVsKeSpread = objRoe !== null ? Number((objRoe - costOfEquityPct).toFixed(2)) : null;

  const comparisonRows: Stage2ComparisonRow[] = [
    // Group 1: Beta & Struktur Modal
    {
      id: 'cmp-beta-levered',
      group: 'beta',
      indicator: 'Beta Objek (Re-levered βL) vs Beta Industri Damodaran',
      objectValueLabel: `${appliedLeveredBeta.toFixed(2)} (${isBetaOverridden ? 'Override' : 'Hamada'})`,
      externalBenchmarkLabel: `βU ${damodaranUnleveredBeta.toFixed(2)} · Raw β ${damodaranRawBeta.toFixed(2)} (${macroBenchmark.damodaranSector})`,
      spreadLabel: `${betaDiffVsRaw >= 0 ? '+' : ''}${betaDiffVsRaw.toFixed(2)} vs Raw β`,
      status: Math.abs(betaDiffVsRaw) <= 0.25 ? 'favorable' : betaDiffVsRaw > 0.25 ? 'caution' : 'neutral',
      interpretation:
        betaDiffVsRaw > 0.25
          ? 'Risiko sistematis ekuitas objek lebih tinggi dari rata-rata industri global akibat leverage lebih besar.'
          : betaDiffVsRaw < -0.15
            ? 'Beta objek lebih defensif dibanding rata-rata industri Damodaran karena porsi utang berbunga lebih rendah.'
            : 'Beta objek selaras dengan profil risiko sistematis sektor pembanding Damodaran.',
    },
    {
      id: 'cmp-de-structure',
      group: 'beta',
      indicator: 'Struktur Utang Berbunga / Ekuitas (D/E) & Batas DER PMK 169',
      objectValueLabel: `D/E ${appliedDebtToEquityPct.toFixed(1)}% (Wd ${appliedWdPct.toFixed(1)}%) · DER ${accountingDerRatio.toFixed(2)}x`,
      externalBenchmarkLabel: `D/E Industri ${damodaranDeRatioPct.toFixed(1)}% · Batas PMK 169 ≤ 4,00x`,
      spreadLabel: `${deDiffVsIndustry >= 0 ? '+' : ''}${deDiffVsIndustry.toFixed(1)} pp vs Industri`,
      status: !pmk169Compliant ? 'caution' : appliedDebtToEquityPct <= damodaranDeRatioPct + 25 ? 'favorable' : 'neutral',
      interpretation: !pmk169Compliant
        ? 'DER akuntansi melampaui batas 4:1 PMK 169/2015; perhatikan koreksi fiskal biaya bunga.'
        : 'Struktur permodalan memenuhi ketentuan PMK 169/2015 sehingga tax shield bunga dapat diakui penuh.',
    },
    // Group 2: Biaya Modal (Ke, Kd, WACC) vs Acuan SBN, SEKI & Damodaran
    {
      id: 'cmp-ke-vs-rf-erp',
      group: 'cost_of_capital',
      indicator: 'Cost of Equity (Ke) vs Yield SBN 10Y (Rf) & ERP/CRP Damodaran',
      objectValueLabel: `Ke ${costOfEquityPct.toFixed(2)}% (SCRP ${(sizePremiumPct + specificCompanyRiskPct).toFixed(2)}%)`,
      externalBenchmarkLabel: `Rf ${riskFreeRatePct.toFixed(2)}% · ERP ${equityRiskPremiumPct.toFixed(2)}% · CRP ${countryRiskPremiumPct.toFixed(2)}%`,
      spreadLabel: `+${equitySpreadOverRfPct.toFixed(2)} pp di atas SBN 10Y`,
      status: costOfEquityPct >= riskFreeRatePct + 4 && costOfEquityPct <= 22 ? 'favorable' : 'caution',
      interpretation: `Premi risiko total atas obligasi negara RI (SBN 10Y ${refYear}) sebesar ${equitySpreadOverRfPct.toFixed(2)}%, mencakup risiko pasar Indonesia (${macroBenchmark.sovereignRating}) dan premi ukuran/spesifik non-Tbk.`,
    },
    {
      id: 'cmp-kd-vs-seki',
      group: 'cost_of_capital',
      indicator: 'Cost of Debt (Kd) vs Suku Bunga Kredit SEKI I.26 & BI Rate',
      objectValueLabel: `Pre-Tax ${costOfDebtPreTaxPct.toFixed(2)}% · After-Tax ${costOfDebtAfterTaxPct.toFixed(2)}%${impliedKdPreTaxFrom8APct !== null ? ` (8A: ${impliedKdPreTaxFrom8APct.toFixed(2)}%)` : ''}`,
      externalBenchmarkLabel: `SEKI KI ${sekiKiRatePct.toFixed(2)}% · KMK ${sekiKmkRatePct.toFixed(2)}% · BI Rate ${macroBenchmark.valuationMacro.biRatePct.toFixed(2)}%`,
      spreadLabel: `${kdSpreadVsSekiKi >= 0 ? '+' : ''}${kdSpreadVsSekiKi.toFixed(2)} pp vs KI (+${kdSpreadVsBiRate.toFixed(2)} pp vs BI)`,
      status: Math.abs(kdSpreadVsSekiKi) <= 2.0 ? 'favorable' : 'caution',
      interpretation:
        impliedKdPreTaxFrom8APct !== null && Math.abs(impliedKdPreTaxFrom8APct - sekiKiRatePct) > 3.0
          ? `Implied bunga 8A (${impliedKdPreTaxFrom8APct.toFixed(2)}%) menyimpang cukup lebar dari Kredit Investasi SEKI I.26 (${sekiKiRatePct.toFixed(2)}%); cek jadwal pinjaman aktual atau pinjaman afiliasi.`
          : `Biaya utang pre-tax sejalan dengan suku bunga kredit komersial Bank Umum SEKI I.26 tahun ${refYear}.`,
    },
    {
      id: 'cmp-wacc-vs-rf',
      group: 'cost_of_capital',
      indicator: 'WACC Objek vs Yield SBN 10Y (Rf) & Cost of Equity (Ke)',
      objectValueLabel: `WACC ${waccPct.toFixed(2)}% (We ${appliedWePct.toFixed(1)}% / Wd ${appliedWdPct.toFixed(1)}%)`,
      externalBenchmarkLabel: `SBN 10Y ${riskFreeRatePct.toFixed(2)}% · Ke ${costOfEquityPct.toFixed(2)}%`,
      spreadLabel: `+${waccSpreadOverRfPct.toFixed(2)} pp di atas Rf`,
      status: waccPct > riskFreeRatePct + 2.5 && waccPct <= costOfEquityPct + 0.01 ? 'favorable' : 'caution',
      interpretation: `Tingkat diskonto WACC ${waccPct.toFixed(2)}% mencerminkan biaya modal tertimbang untuk mendiskontokan FCFF Tahap 4 (spread +${waccSpreadOverRfPct.toFixed(2)}% atas SBN 10Y).`,
    },
    // Group 3: Pertumbuhan & Profitabilitas Objek vs PDB Nasional, SEKI & Benchmark Industri
    {
      id: 'cmp-growth-vs-pdb',
      group: 'growth_margin',
      indicator: 'Pertumbuhan Pendapatan Objek vs PDB Nasional & Sektor SEKI VII.2',
      objectValueLabel:
        objGrowthRef !== null
          ? `${macroBenchmark.companyRevenueCagrPct !== null ? 'CAGR' : 'YoY'} ${objGrowthRef.toFixed(2)}%`
          : 'Data historis < 2 thn',
      externalBenchmarkLabel: `SEKI #${macroBenchmark.sekiSectorId}: ${sekiSectorGrowth.toFixed(2)}% · PDB RI: ${nationalGdpGrowth.toFixed(2)}%`,
      spreadLabel:
        growthVsSekiSpread !== null
          ? `${growthVsSekiSpread >= 0 ? '+' : ''}${growthVsSekiSpread.toFixed(2)} pp vs SEKI`
          : '—',
      status:
        growthVsSekiSpread === null
          ? 'neutral'
          : growthVsSekiSpread >= -1 && growthVsSekiSpread <= 10
            ? 'favorable'
            : 'caution',
      interpretation:
        growthVsSekiSpread === null
          ? 'Lengkapi minimal 2 tahun historis di Tahap 1 untuk mengukur CAGR pendapatan objek terhadap PDB sektor SEKI.'
          : growthVsSekiSpread > 10
            ? 'Pertumbuhan historis jauh melampaui sektor SEKI; proyeksi Tahap 3 perlu diperlambat bertahap (mean-reversion) menuju laju sektor/PDB.'
            : growthVsSekiSpread < -1
              ? 'Pertumbuhan historis di bawah laju sektor SEKI; proyeksi Tahap 3 sebaiknya konservatif kecuali ada bukti ekspansi kapasitas.'
              : 'Pertumbuhan historis sejalan dengan ekspansi sektor SEKI dan PDB nasional.',
    },
    {
      id: 'cmp-gross-ebitda-margin',
      group: 'growth_margin',
      indicator: `Margin Kotor & EBITDA Objek (${historicalBaseYearUsed ?? refYear}) vs Benchmark KLU`,
      objectValueLabel: hasHistoricalTMinus1Data
        ? `GM ${objGrossMargin.toFixed(1)}% · EBITDA ${objEbitdaMargin.toFixed(1)}%`
        : 'Belum ada data 8A',
      externalBenchmarkLabel: `KLU GM ${macroBenchmark.klu.typicalGrossMarginRange[0]}–${macroBenchmark.klu.typicalGrossMarginRange[1]}% · EBITDA ${macroBenchmark.klu.typicalEbitdaMarginRange[0]}–${macroBenchmark.klu.typicalEbitdaMarginRange[1]}%`,
      spreadLabel:
        macroBenchmark.ebitdaMarginPosition === 'dalam_rentang'
          ? 'Dalam rentang sektor'
          : macroBenchmark.ebitdaMarginPosition === 'di_atas_sektor'
            ? 'Di atas sektor'
            : 'Di bawah sektor',
      status:
        !hasHistoricalTMinus1Data
          ? 'neutral'
          : macroBenchmark.ebitdaMarginPosition === 'dalam_rentang'
            ? 'favorable'
            : 'caution',
      interpretation:
        macroBenchmark.ebitdaMarginPosition === 'di_atas_sektor'
          ? 'Profitabilitas melampaui rentang wajar KLU; uji kewajaran HPP/transaksi afiliasi dan hindari ekstrapolasi margin puncak secara permanen.'
          : macroBenchmark.ebitdaMarginPosition === 'di_bawah_sektor'
            ? 'Margin di bawah rentang sektor; periksa struktur biaya usaha, potensi pengalihan laba (transfer pricing), atau efisiensi operasional.'
            : 'Struktur margin kotor dan EBITDA berada dalam koridor wajar industri KLU.',
    },
    {
      id: 'cmp-roe-vs-ke',
      group: 'growth_margin',
      indicator: `ROE Objek (${historicalBaseYearUsed ?? refYear}) vs Cost of Equity (Ke)`,
      objectValueLabel: objRoe !== null ? `ROE ${objRoe.toFixed(2)}%` : 'Belum ada data 8A',
      externalBenchmarkLabel: `Cost of Equity (Ke) ${costOfEquityPct.toFixed(2)}%`,
      spreadLabel:
        roeVsKeSpread !== null
          ? `${roeVsKeSpread >= 0 ? '+' : ''}${roeVsKeSpread.toFixed(2)} pp (ROE − Ke)`
          : '—',
      status:
        roeVsKeSpread === null
          ? 'neutral'
          : roeVsKeSpread >= 0
            ? 'favorable'
            : 'caution',
      interpretation:
        roeVsKeSpread === null
          ? 'Data laba bersih & ekuitas T-1 belum tersedia.'
          : roeVsKeSpread >= 0
            ? 'Perusahaan menciptakan nilai tambah ekonomi (ROE ≥ Ke), mendukung indikasi nilai wajar di atas nilai buku (PBV > 1,0x).'
            : 'ROE historis di bawah Cost of Equity (Ke), mengindikasikan imbal hasil ekuitas belum menutup biaya modal sehingga bobot pendekatan aset (NAV) patut dipertimbangkan.',
    },
  ];

  // Quantitative Recommendations Bridging Stage 2 -> Stage 3 & Stage 4
  const suggestedStartGrowthPct = Number(
    Math.max(
      2.0,
      Math.min(
        18.0,
        objGrowthRef !== null
          ? objGrowthRef * 0.55 + sekiSectorGrowth * 0.45
          : sekiSectorGrowth
      )
    ).toFixed(1)
  );
  const suggestedTerminalGrowthPct = Number(
    Math.max(
      2.0,
      Math.min(
        4.5,
        Math.min(nationalGdpGrowth, macroBenchmark.valuationMacro.inflationPct + 1.5)
      )
    ).toFixed(1)
  );

  const recNotes: string[] = [
    `Tahap 3 (Pro-Forma): Mulai proyeksi Tahun T (${valYear}) dari basis T-1 (${historicalBaseYearUsed ?? refYear}) dengan pertumbuhan awal sekitar ${suggestedStartGrowthPct.toFixed(1)}% yang melandai ke terminal growth g ≤ ${suggestedTerminalGrowthPct.toFixed(1)}% (di bawah PDB riil ${nationalGdpGrowth.toFixed(2)}%).`,
    `Tahap 3 (Bunga & Pajak): Gunakan estimasi bunga utang ${costOfDebtPreTaxPct.toFixed(2)}% (${kdSource === 'implied_8a' ? 'Implied 8A' : kdSource === 'seki_kmk' ? 'SEKI I.26 KMK' : kdSource === 'manual' ? 'Override Manual' : 'SEKI I.26 KI'}) dan tarif PPh Badan ${corporateTaxRatePct.toFixed(1)}%.`,
    `Tahap 4 (Valuasi DCF): Terapkan Beta Re-levered ${appliedLeveredBeta.toFixed(2)}, Cost of Equity ${costOfEquityPct.toFixed(2)}%, Kd after-tax ${costOfDebtAfterTaxPct.toFixed(2)}%, dan WACC ${waccPct.toFixed(2)}% (Wd ${appliedWdPct.toFixed(1)}% / We ${appliedWePct.toFixed(1)}%).`,
  ];

  const bizvalSummary: Stage2BizvalBaselineSummary = {
    appliedUnleveredBeta,
    appliedDebtToEquityPct,
    appliedLeveredBeta,
    riskFreeRatePct,
    costOfEquityPct,
    costOfDebtPreTaxPct,
    costOfDebtAfterTaxPct,
    waccPct,
    suggestedStartGrowthPct,
    suggestedTerminalGrowthPct,
  };

  const diskontoMichael = computeDiskontoMichael({
    damodaranSector: macroBenchmark.damodaranSector,
    referenceYear: refYear,
    valuationYear: valYear,
    config: cfg.diskontoMichael,
    corporateTaxRatePct,
    fallbackRfPct: macroBenchmark.valuationMacro.govtBond10YPct,
    fallbackKdPct: sekiKiRatePct,
  });

  const activeMethod: CostOfCapitalActiveMethod =
    cfg.activeMethod === 'diskonto_michael' ? 'diskonto_michael' : 'bizval';

  if (activeMethod === 'diskonto_michael') {
    const dm = diskontoMichael.aligned;
    const dmStartGrowth = Number(diskontoMichael.growthResult.pendek.toFixed(1));
    const dmTerminalGrowth = Number(diskontoMichael.growthResult.pilih.toFixed(1));
    const dmTaxShieldBenefitPct = Number((dm.kdPreTaxPct - dm.kdAfterTaxPct).toFixed(2));
    const dmHamadaFormula = `βL = ${dm.bu.toFixed(3)} × [1 + (1 − ${corporateTaxRatePct.toFixed(1)}%) × ${dm.deRatio.toFixed(3)}] = ${dm.bl.toFixed(2)} (Diskonto Michael · ${diskontoMichael.effectiveBasis === 'idn' ? 'BEI' : 'Damodaran'})`;

    const dmNotes: string[] = [
      `Metode Aktif: Diskonto Michael (${diskontoMichael.effectiveBasisLabel}). Rf efektif ${dm.rfPct.toFixed(2)}% (SUN ${diskontoMichael.sunRawPct.toFixed(2)}%${diskontoMichael.config.dsExcluded ? ` − DS ${diskontoMichael.dsAppliedPct.toFixed(2)}%` : ', tanpa pengurangan DS'}).`,
      `CAPM Diskonto Michael (CRP di luar βL): Ke = Rf (${dm.rfPct.toFixed(2)}%) + βL (${dm.bl.toFixed(2)}) × ERP pasar matang (${dm.matureErpPct.toFixed(2)}%) + ${diskontoMichael.config.crpBasis === 'ds' ? 'DS' : 'CRP'} (${dm.crpPct.toFixed(2)}%) + SRP (${dm.srpPct.toFixed(2)}%) = ${dm.kePct.toFixed(2)}%.`,
      `WACC Diskonto Michael: ${dm.waccPct.toFixed(2)}% (We ${dm.wePct.toFixed(1)}% / Wd ${dm.wdPct.toFixed(1)}%, Kd pre-tax ${dm.kdPreTaxPct.toFixed(2)}%, Kd after-tax ${dm.kdAfterTaxPct.toFixed(2)}%) · Pertumbuhan awal ${dmStartGrowth.toFixed(1)}% dan going concern g = ${dmTerminalGrowth.toFixed(1)}%.`,
    ];

    return {
      activeMethod: 'diskonto_michael',
      activeMethodLabel: `Diskonto Michael (${diskontoMichael.effectiveBasis === 'idn' ? 'Basis BEI' : 'Basis Damodaran'})`,
      valuationYear: valYear,
      referenceYear: refYear,
      hasHistoricalTMinus1Data,
      historicalBaseYearUsed,
      interestBearingDebtTMinus1,
      totalLiabilitiesTMinus1,
      totalEquityTMinus1,
      interestExpenseTMinus1,
      historicalDebtToEquityPct,
      accountingDerRatio,
      pmk169Compliant,
      historicalWdPct,
      historicalWePct,
      capitalStructureSource: useManualCap ? 'manual' : 'historical_t_minus_1',
      appliedDebtToEquityPct: dm.dePct,
      appliedWdPct: dm.wdPct,
      appliedWePct: dm.wePct,
      damodaranUnleveredBeta,
      damodaranRawBeta,
      damodaranDeRatioPct,
      appliedUnleveredBeta: Number(dm.bu.toFixed(2)),
      corporateTaxRatePct,
      computedReleveredBeta: dm.bl,
      appliedLeveredBeta: dm.bl,
      hamadaFormulaString: dmHamadaFormula,
      isBetaOverridden: false,
      riskFreeRatePct: dm.rfPct,
      erpBasis,
      equityRiskPremiumPct: dm.matureErpPct,
      countryRiskPremiumPct: dm.crpPct,
      sizePremiumPct: 0,
      specificCompanyRiskPct: dm.srpPct,
      costOfEquityPct: dm.kePct,
      equitySpreadOverRfPct: Number((dm.kePct - dm.rfPct).toFixed(2)),
      kdSource: 'seki_ki',
      impliedKdPreTaxFrom8APct,
      sekiKiRatePct: dm.kdPreTaxPct,
      sekiKmkRatePct: Number(diskontoMichael.sekiKmkPct.toFixed(2)),
      costOfDebtPreTaxPct: dm.kdPreTaxPct,
      taxShieldBenefitPct: dmTaxShieldBenefitPct,
      costOfDebtAfterTaxPct: dm.kdAfterTaxPct,
      taxShieldNote,
      waccPct: dm.waccPct,
      waccSpreadOverRfPct: Number((dm.waccPct - dm.rfPct).toFixed(2)),
      autoSyncToStages3And4: cfg.autoSyncToStages3And4 !== false,
      comparisonRows,
      stage3And4Recommendations: {
        suggestedStartGrowthPct: dmStartGrowth,
        suggestedTerminalGrowthPct: dmTerminalGrowth,
        suggestedInterestRatePct: dm.kdPreTaxPct,
        suggestedWaccPct: dm.waccPct,
        suggestedKePct: dm.kePct,
        notes: dmNotes,
      },
      bizvalSummary,
      diskontoMichael,
    };
  }

  return {
    activeMethod: 'bizval',
    activeMethodLabel: 'Bizval (CAPM Standar)',
    valuationYear: valYear,
    referenceYear: refYear,
    hasHistoricalTMinus1Data,
    historicalBaseYearUsed,
    interestBearingDebtTMinus1,
    totalLiabilitiesTMinus1,
    totalEquityTMinus1,
    interestExpenseTMinus1,
    historicalDebtToEquityPct,
    accountingDerRatio,
    pmk169Compliant,
    historicalWdPct,
    historicalWePct,
    capitalStructureSource: useManualCap ? 'manual' : 'historical_t_minus_1',
    appliedDebtToEquityPct,
    appliedWdPct,
    appliedWePct,
    damodaranUnleveredBeta,
    damodaranRawBeta,
    damodaranDeRatioPct,
    appliedUnleveredBeta,
    corporateTaxRatePct,
    computedReleveredBeta,
    appliedLeveredBeta,
    hamadaFormulaString: hamada.formulaString,
    isBetaOverridden,
    riskFreeRatePct,
    erpBasis,
    equityRiskPremiumPct,
    countryRiskPremiumPct,
    sizePremiumPct,
    specificCompanyRiskPct,
    costOfEquityPct,
    equitySpreadOverRfPct,
    kdSource,
    impliedKdPreTaxFrom8APct,
    sekiKiRatePct,
    sekiKmkRatePct,
    costOfDebtPreTaxPct,
    taxShieldBenefitPct,
    costOfDebtAfterTaxPct,
    taxShieldNote,
    waccPct,
    waccSpreadOverRfPct,
    autoSyncToStages3And4: cfg.autoSyncToStages3And4 !== false,
    comparisonRows,
    stage3And4Recommendations: {
      suggestedStartGrowthPct,
      suggestedTerminalGrowthPct,
      suggestedInterestRatePct: costOfDebtPreTaxPct,
      suggestedWaccPct: waccPct,
      suggestedKePct: costOfEquityPct,
      notes: recNotes,
    },
    bizvalSummary,
    diskontoMichael,
  };
}

/**
 * Resolves effective Stage 3 Assumptions using shared Stage 2 Cost of Capital state
 * when `autoSyncToStages3And4` is enabled.
 */
export function resolveEffectiveStage3Assumptions(
  rawAssumptions: ProjectionAssumptions,
  costOfCapital: Stage2CostOfCapitalResult
): ProjectionAssumptions {
  if (!costOfCapital.autoSyncToStages3And4) {
    return rawAssumptions;
  }
  return {
    ...rawAssumptions,
    effectiveTaxRatePct: costOfCapital.corporateTaxRatePct,
    interestRateOnDebtPct: costOfCapital.costOfDebtPreTaxPct,
  };
}

/**
 * Resolves effective Stage 4 Valuation Inputs using shared Stage 2 Cost of Capital state
 * when `autoSyncToStages3And4` is enabled.
 */
export function resolveEffectiveStage4Inputs(
  rawInputs: ValuationInputs,
  costOfCapital: Stage2CostOfCapitalResult
): ValuationInputs {
  if (!costOfCapital.autoSyncToStages3And4) {
    return rawInputs;
  }
  return {
    ...rawInputs,
    riskFreeRatePct: costOfCapital.riskFreeRatePct,
    equityRiskPremiumPct: costOfCapital.equityRiskPremiumPct,
    countryRiskPremiumPct:
      costOfCapital.activeMethod === 'diskonto_michael'
        ? costOfCapital.countryRiskPremiumPct
        : 0,
    betaLevered: costOfCapital.appliedLeveredBeta,
    sizePremiumPct: costOfCapital.sizePremiumPct,
    specificCompanyRiskPct: costOfCapital.specificCompanyRiskPct,
    costOfDebtPreTaxPct: costOfCapital.costOfDebtPreTaxPct,
    targetDebtWeightPct: costOfCapital.appliedWdPct,
  };
}
