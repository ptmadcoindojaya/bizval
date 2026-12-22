import { AgentStageId, ToolExecutionTrace } from '../types/agent';
import { ComputedNeracaYear } from '../types/financial';
import {
  AnomalyCheckItem,
  ComputedYearMetrics,
  ProjectionAssumptions,
  TaxCapitalGainResult,
  ValuationInputs,
  ValuationProject,
  ValuationResult,
} from '../types/valuation';
import { computeNeracaYears } from '../tools/excelParser';
import {
  computeHistoricalMetrics,
  runHistoricalAnomalyAudit,
} from '../tools/lampiran8aParser';
import {
  computeMacroBenchmark,
  MacroBenchmarkComparison,
} from '../tools/macroKluRegistry';
import { evaluateSe2ChecklistSummary } from '../data/se2Pj2026BusinessMatrix';
import {
  computeStage2CostOfCapital,
  resolveEffectiveStage3Assumptions,
  resolveEffectiveStage4Inputs,
  Stage2CostOfCapitalResult,
} from '../tools/costOfCapitalEngine';
import { buildProFormaModel, ProFormaOutput } from '../tools/proFormaEngine';
import {
  calculateHistoricalRevenueMetrics,
  calculateRevenueProjections,
  resolveRevenueDriverConfig,
} from '../tools/revenueProjection';
import { RevenueProjectionResult } from '../types/projection';
import { calculateProFormaIncomeStatement } from '../tools/proformaIncomeCalculations';
import { ProFormaIncomeStatementResult } from '../types/proformaIncome';
import { calculateProformaBalanceSheet } from '../tools/proformaBalanceSheetCalculations';
import { ProformaBalanceSheetResult } from '../types/proformaBalanceSheet';
import { computeStage4FullBundle } from '../tools/dcfValuationCalculations';
import { Stage4ComputedBundle } from '../types/dcfValuation';
import { computeCapitalGainAndTax } from '../tools/taxCapitalGainEngine';
import { buildDeterministicReportDraft } from '../tools/reportBuilder';

export interface ComputedPipelineSnapshot {
  computedNeracaYears: ComputedNeracaYear[];
  historicalMetrics: ComputedYearMetrics[];
  stage1Anomalies: AnomalyCheckItem[];
  macroBenchmark: MacroBenchmarkComparison;
  costOfCapital: Stage2CostOfCapitalResult;
  revenueProjection: RevenueProjectionResult;
  proFormaIncome: ProFormaIncomeStatementResult;
  proFormaBalanceSheet: ProformaBalanceSheetResult;
  effectiveStage3Assumptions: ProjectionAssumptions;
  effectiveStage4Inputs: ValuationInputs;
  proForma: ProFormaOutput;
  stage4Bundle: Stage4ComputedBundle;
  valuation: ValuationResult;
  taxResult: TaxCapitalGainResult;
}

/**
 * Runs the full deterministic client-side calculation pipeline synchronously.
 * All financial math happens strictly inside the browser (zero external API or DB).
 */
export function computeFullDeterministicPipeline(project: ValuationProject): ComputedPipelineSnapshot {
  const computedNeracaYears = computeNeracaYears(project.stage1.neracaYears ?? []);
  const historicalMetrics = computeHistoricalMetrics(project.stage1.historicalYears);
  const stage1Anomalies = runHistoricalAnomalyAudit(
    project.stage1.historicalYears,
    historicalMetrics,
    project.stage1.neracaYears
  );

  const valuationYear = project.metadata.valuationYear || project.stage2.valuationYear;
  const macroReferenceYear = Math.min(
    valuationYear - 1,
    project.metadata.lastSptYear ?? valuationYear - 1
  );

  const macroBenchmark = computeMacroBenchmark(
    project.metadata.kluCode || project.stage2.kluCode,
    valuationYear,
    historicalMetrics,
    project.stage2.macroOverride,
    {
      sekiSectorId: project.metadata.sekiSectorId ?? project.stage2.sekiSectorId,
      damodaranSector: project.metadata.damodaranSector ?? project.stage2.damodaranSector,
      referenceBaseYear: macroReferenceYear,
    }
  );

  const costOfCapital = computeStage2CostOfCapital({
    macroBenchmark,
    historicalYears: project.stage1.historicalYears,
    historicalMetrics,
    config: project.stage2.costOfCapitalConfig,
    fallbackTaxRatePct: project.stage3.assumptions.effectiveTaxRatePct,
    fallbackSizePremiumPct: project.stage4.inputs.sizePremiumPct,
    fallbackSpecificRiskPct: project.stage4.inputs.specificCompanyRiskPct,
    fallbackTargetDebtWeightPct: project.stage4.inputs.targetDebtWeightPct,
  });

  const revenueHistoricalMetrics = calculateHistoricalRevenueMetrics(
    computedNeracaYears,
    project.stage1.historicalYears,
    macroReferenceYear
  );
  const resolvedRevenueDrivers = resolveRevenueDriverConfig({
    savedDrivers: project.stage3.revenueDrivers,
    historicalMetrics: revenueHistoricalMetrics,
    macroBenchmark,
  });
  const revenueProjection = calculateRevenueProjections(
    resolvedRevenueDrivers,
    revenueHistoricalMetrics,
    project.metadata.companyName,
    valuationYear
  );

  const proFormaIncome = calculateProFormaIncomeStatement({
    projectionRows: revenueProjection.projectionRows,
    baseYear: revenueProjection.baseYear,
    baseRevenue: revenueProjection.baseRevenue,
    historicalYearsData: computedNeracaYears,
    fallbackHistoricalYears: project.stage1.historicalYears,
    referenceYear: macroReferenceYear,
    stage2Reference: {
      inflationPct: macroBenchmark.valuationMacro.inflationPct,
      loanInterestRatePct: costOfCapital.costOfDebtPreTaxPct,
      corporateTaxRatePct: costOfCapital.corporateTaxRatePct,
    },
    customDrivers: project.stage3.proformaIncomeDrivers,
    companyName: project.metadata.companyName,
  });

  const proFormaBalanceSheet = calculateProformaBalanceSheet({
    yearsData: computedNeracaYears,
    fallbackHistoricalYears: project.stage1.historicalYears,
    referenceYear: macroReferenceYear,
    incomeResult: proFormaIncome,
    savedConfig: project.stage3.proformaBalanceSheetConfig,
    companyName: project.metadata.companyName,
  });

  const syncedBaseAssumptions: ProjectionAssumptions = {
    ...project.stage3.assumptions,
    revenueGrowthRates: [...revenueProjection.drivers.growthRatesBase],
    cogsPctOfRevenue: proFormaIncome.driversConfig.cogsPercentOfSales,
    capexPctOfRevenue: proFormaBalanceSheet.fixedAssetsConfig.capexPercentOfSales,
    effectiveTaxRatePct: proFormaIncome.driversConfig.corporateTaxRate,
    arDays: proFormaBalanceSheet.workingCapitalConfig.dsoDays,
    inventoryDays: proFormaBalanceSheet.workingCapitalConfig.dioDays,
    apDays: proFormaBalanceSheet.workingCapitalConfig.dpoDays,
    dividendPayoutRatioPct: proFormaBalanceSheet.financingConfig.dividendPayoutRatio,
  };

  const effectiveStage3Assumptions = resolveEffectiveStage3Assumptions(
    syncedBaseAssumptions,
    costOfCapital
  );
  const effectiveStage4Inputs = resolveEffectiveStage4Inputs(
    project.stage4.inputs,
    costOfCapital
  );

  const proForma = buildProFormaModel(
    project.stage1.historicalYears,
    historicalMetrics,
    effectiveStage3Assumptions,
    macroBenchmark.valuationMacro.sectorGrowthPct,
    macroReferenceYear,
    proFormaIncome.baseCase.years,
    proFormaBalanceSheet.baseCase.years
  );

  const { bundle: stage4Bundle, valuationResult: valuation } = computeStage4FullBundle({
    project,
    computedNeracaYears,
    historicalMetrics,
    macroBenchmark,
    costOfCapital,
    proFormaIncome,
    proFormaBalanceSheet,
    effectiveStage4Inputs,
    effectiveTaxRatePct: effectiveStage3Assumptions.effectiveTaxRatePct,
    terminalGrowthRatePct: effectiveStage3Assumptions.terminalGrowthRatePct,
  });

  const taxResult = computeCapitalGainAndTax({
    valuation,
    totalIssuedShares: valuation.totalIssuedShares,
    inputs: project.stage5.inputs,
    subjekPengalihName: project.metadata.taxpayerName,
    companyName: project.metadata.companyName,
    metadataAcquisitionBasis: project.metadata.acquisitionCostBasis,
  });

  return {
    computedNeracaYears,
    historicalMetrics,
    stage1Anomalies,
    macroBenchmark,
    costOfCapital,
    revenueProjection,
    proFormaIncome,
    proFormaBalanceSheet,
    effectiveStage3Assumptions,
    effectiveStage4Inputs,
    proForma,
    stage4Bundle,
    valuation,
    taxResult,
  };
}

/**
 * Executes the deterministic tool(s) bound to a specific Agent Stage
 * and produces both the structured LLM payload and an auditable execution trace.
 */
export function executeDeterministicStageTool(
  stageId: AgentStageId,
  project: ValuationProject
): {
  snapshot: ComputedPipelineSnapshot;
  trace: ToolExecutionTrace[];
  deterministicPayload: Record<string, unknown>;
} {
  const t0 = performance.now();
  const snapshot = computeFullDeterministicPipeline(project);
  const durationMs = Math.max(1, Math.round(performance.now() - t0));
  const nowIso = new Date().toISOString();

  switch (stageId) {
    case 1: {
      const hasCritical = snapshot.stage1Anomalies.some((a) => a.severity === 'critical');
      const hasWarn = snapshot.stage1Anomalies.some((a) => a.severity === 'warning');
      return {
        snapshot,
        trace: [
          {
            toolId: 'excel_parser_8a',
            toolName: 'excelParser.parseAndAudit8A',
            executedAt: nowIso,
            durationMs,
            status: hasCritical ? 'error' : hasWarn ? 'warning' : 'success',
            summary: `${snapshot.computedNeracaYears.length} tahun 8A-6 (${snapshot.historicalMetrics.length} tahun aktif); ${snapshot.stage1Anomalies.length} temuan audit deterministik.`,
          },
        ],
        deterministicPayload: {
          unitScale: project.stage1.unitScale,
          inputMode: 'single_transcript_2col',
          valuationYear: project.metadata.valuationYear,
          lastSptYear: project.metadata.lastSptYear,
          yearsCount: snapshot.historicalMetrics.length,
          neraca8A6Summary: snapshot.computedNeracaYears.map((n) => ({
            year: n.year,
            totalAktivaLancar: n.totalAktivaLancar,
            totalAktivaTetapBersih: n.totalAktivaTetapBersih,
            totalAktivaTidakLancar: n.totalAktivaTidakLancar,
            totalAktiva: n.totalAktiva,
            totalHutangLancar: n.totalHutangLancar,
            totalKewajibanTidakLancar: n.totalKewajibanTidakLancar,
            totalKewajiban: n.totalKewajiban,
            totalEkuitas: n.totalEkuitas,
            neracaSeimbang: n.neracaSeimbang,
            selisihNeraca: n.selisihNeraca,
            piutangPihakIstimewa: n.piutangUsahaPihakIstimewa + n.piutangLainPihakIstimewa,
            hutangPihakIstimewa:
              n.hutangUsahaPihakIstimewa + n.hutangUsahaJangkaPanjangPihakIstimewa,
            penjualanBersih: n.penjualanBersih ?? 0,
            hpp: n.hpp ?? 0,
            labaKotor: n.labaKotor ?? 0,
            labaUsaha: n.labaUsaha ?? 0,
            labaSebelumPajak: n.labaSebelumPajak ?? 0,
            bebanPajak: n.bebanPajak ?? 0,
            labaBersih: n.labaBersih ?? 0,
          })),
          historicalMetrics: snapshot.historicalMetrics,
          deterministicAnomalies: snapshot.stage1Anomalies,
        },
      };
    }
    case 2: {
      const coc = snapshot.costOfCapital;
      const se2 = evaluateSe2ChecklistSummary(project.stage2.se2Classification);
      return {
        snapshot,
        trace: [
          {
            toolId: 'macro_klu_benchmark',
            toolName: 'macroKluRegistry + costOfCapitalEngine + se2Pj2026Matrix',
            executedAt: nowIso,
            durationMs,
            status: coc.pmk169Compliant ? 'success' : 'warning',
            summary: `Metode ${coc.activeMethodLabel} · Basis T-1 (${snapshot.macroBenchmark.macroReferenceYear}) untuk T (${snapshot.macroBenchmark.valuationYear}): βL ${coc.appliedLeveredBeta.toFixed(2)}, Ke ${coc.costOfEquityPct.toFixed(2)}%, Kd(at) ${coc.costOfDebtAfterTaxPct.toFixed(2)}%, WACC ${coc.waccPct.toFixed(2)}% · SE-2/PJ/2026: ${se2.category.code} Kondisi ${se2.condition.conditionNumber} (${se2.selectedApproach}, ceklis ${se2.checkedCount}/${se2.totalItems}).`,
          },
        ],
        deterministicPayload: {
          valuationYear: snapshot.macroBenchmark.valuationYear,
          macroReferenceYear: snapshot.macroBenchmark.macroReferenceYear,
          basisNote: `Seluruh data rujukan makroekonomi (SEKI, SBN 10Y, inflasi, BI Rate, kredit) dan Damodaran menggunakan Basis T-1 (${snapshot.macroBenchmark.macroReferenceYear}) untuk Tahun Penilaian T (${snapshot.macroBenchmark.valuationYear}).`,
          klu: snapshot.macroBenchmark.klu,
          sekiSectorId: snapshot.macroBenchmark.sekiSectorId,
          sekiSectorName: snapshot.macroBenchmark.sekiSectorName,
          damodaranSector: snapshot.macroBenchmark.damodaranSector,
          damodaranBeta: snapshot.macroBenchmark.damodaranBeta,
          damodaranErpRatingPct: snapshot.macroBenchmark.damodaranErpRatingPct,
          damodaranErpCdsPct: snapshot.macroBenchmark.damodaranErpCdsPct,
          damodaranCrpRatingPct: snapshot.macroBenchmark.damodaranCrpRatingPct,
          sovereignRating: snapshot.macroBenchmark.sovereignRating,
          sekiLendingRateKmkPct: snapshot.macroBenchmark.sekiLendingRateKmkPct,
          sekiLendingRateKiPct: snapshot.macroBenchmark.sekiLendingRateKiPct,
          valuationMacro: snapshot.macroBenchmark.valuationMacro,
          costOfCapitalTMinus1: {
            activeMethod: coc.activeMethod,
            activeMethodLabel: coc.activeMethodLabel,
            historicalBaseYearUsed: coc.historicalBaseYearUsed,
            capitalStructureSource: coc.capitalStructureSource,
            interestBearingDebtTMinus1: coc.interestBearingDebtTMinus1,
            totalLiabilitiesTMinus1: coc.totalLiabilitiesTMinus1,
            totalEquityTMinus1: coc.totalEquityTMinus1,
            interestExpenseTMinus1: coc.interestExpenseTMinus1,
            historicalDebtToEquityPct: coc.historicalDebtToEquityPct,
            accountingDerRatio: coc.accountingDerRatio,
            pmk169Compliant: coc.pmk169Compliant,
            appliedDebtToEquityPct: coc.appliedDebtToEquityPct,
            appliedWdPct: coc.appliedWdPct,
            appliedWePct: coc.appliedWePct,
            corporateTaxRatePct: coc.corporateTaxRatePct,
            damodaranUnleveredBeta: coc.damodaranUnleveredBeta,
            damodaranRawBeta: coc.damodaranRawBeta,
            damodaranDeRatioPct: coc.damodaranDeRatioPct,
            computedReleveredBeta: coc.computedReleveredBeta,
            appliedLeveredBeta: coc.appliedLeveredBeta,
            hamadaFormulaString: coc.hamadaFormulaString,
            isBetaOverridden: coc.isBetaOverridden,
            riskFreeRatePct: coc.riskFreeRatePct,
            erpBasis: coc.erpBasis,
            equityRiskPremiumPct: coc.equityRiskPremiumPct,
            countryRiskPremiumPct: coc.countryRiskPremiumPct,
            sizePremiumPct: coc.sizePremiumPct,
            specificCompanyRiskPct: coc.specificCompanyRiskPct,
            costOfEquityPct: coc.costOfEquityPct,
            equitySpreadOverRfPct: coc.equitySpreadOverRfPct,
            kdSource: coc.kdSource,
            impliedKdPreTaxFrom8APct: coc.impliedKdPreTaxFrom8APct,
            costOfDebtPreTaxPct: coc.costOfDebtPreTaxPct,
            taxShieldBenefitPct: coc.taxShieldBenefitPct,
            costOfDebtAfterTaxPct: coc.costOfDebtAfterTaxPct,
            taxShieldNote: coc.taxShieldNote,
            waccPct: coc.waccPct,
            waccSpreadOverRfPct: coc.waccSpreadOverRfPct,
            autoSyncToStages3And4: coc.autoSyncToStages3And4,
          },
          comparisonMatrix: coc.comparisonRows,
          stage3And4Recommendations: coc.stage3And4Recommendations,
          historicalComparison: snapshot.macroBenchmark.historicalSeries,
          companyRevenueCagrPct: snapshot.macroBenchmark.companyRevenueCagrPct,
          avgSectorGrowthPct: snapshot.macroBenchmark.avgSectorGrowthPct,
          growthOutperformancePct: snapshot.macroBenchmark.growthOutperformancePct,
          avgCompanyGrossMarginPct: snapshot.macroBenchmark.avgCompanyGrossMarginPct,
          avgCompanyEbitdaMarginPct: snapshot.macroBenchmark.avgCompanyEbitdaMarginPct,
          grossMarginPosition: snapshot.macroBenchmark.grossMarginPosition,
          ebitdaMarginPosition: snapshot.macroBenchmark.ebitdaMarginPosition,
          se2BusinessClassification: {
            regulation: 'SE-2/PJ/2026 (12 Maret 2026 — Penilaian Bisnis Kriteria II)',
            categoryCode: se2.category.code,
            categoryTitle: se2.category.title,
            conditionNumber: se2.condition.conditionNumber,
            conditionTitle: se2.condition.title,
            objectConditions: se2.condition.objectConditions,
            recommendedApproach: se2.recommendedApproach,
            selectedApproach: se2.selectedApproach,
            approachAlignedWithMatrix: se2.approachAlignedWithMatrix,
            checklistProgress: `${se2.checkedCount}/${se2.totalItems} (${se2.completionPct}%)`,
            checkedDataByGroup: se2.checkedByGroup,
            missingDataByGroup: se2.missingByGroup,
            administratorNotes: se2.notes,
          },
          analystMacroNotes: project.stage2.analystMacroNotes,
        },
      };
    }
    case 3: {
      const hasCritical = snapshot.proForma.validationChecks.some((c) => c.severity === 'critical');
      const hasWarn =
        snapshot.proForma.validationChecks.some((c) => c.severity === 'warning') ||
        snapshot.revenueProjection.isPassiveEntity;
      const revProj = snapshot.revenueProjection;
      const incProj = snapshot.proFormaIncome;
      const bsProj = snapshot.proFormaBalanceSheet;
      const bsAllYears = [bsProj.baseCase.baseYearData, ...bsProj.baseCase.years];
      const bsAllBalanced = bsAllYears.every((y) => y.neracaSeimbang);
      const bsMaxDiscrepancy = Math.max(...bsAllYears.map((y) => y.selisihNeraca));
      return {
        snapshot,
        trace: [
          {
            toolId: 'revenue_projection_engine',
            toolName: 'revenueProjection.calculateRevenueProjections',
            executedAt: nowIso,
            durationMs,
            status: revProj.isPassiveEntity ? 'warning' : 'success',
            summary: revProj.isPassiveEntity
              ? `Deteksi entitas pasif/holding (Rata-rata Penjualan 3 Thn = Rp 0); top-line dikunci 0% pada Basis T-1 (${revProj.baseYear}).`
              : `Basis T-1 (${revProj.baseYear}): Pendapatan Rp ${revProj.baseRevenue.toLocaleString('id-ID')} → CAGR 5-Thn Base ${revProj.cagr5Year.baseCase.toFixed(2)}% (Rentang ${revProj.cagr5Year.pessimistic.toFixed(2)}%–${revProj.cagr5Year.optimistic.toFixed(2)}%) · SEKI #${revProj.drivers.selectedSectorId} (${revProj.drivers.sectorGrowthRate.toFixed(2)}%).`,
          },
          {
            toolId: 'proforma_income_engine',
            toolName: 'proformaIncomeCalculations.calculateProFormaIncomeStatement',
            executedAt: nowIso,
            durationMs,
            status: incProj.baseCase.total5YearNetIncome < 0 ? 'warning' : 'success',
            summary: `Base Case 5-Thn: GPM ${incProj.baseCase.avgGrossMargin.toFixed(2)}%, EBITDA Margin ${incProj.baseCase.avgEbitdaMargin.toFixed(2)}%, EBIT Margin ${incProj.baseCase.avgEbitMargin.toFixed(2)}%, Net Margin ${incProj.baseCase.avgNetMargin.toFixed(2)}% · Total EAT Rp ${incProj.baseCase.total5YearNetIncome.toLocaleString('id-ID')}.`,
          },
          {
            toolId: 'proforma_balance_sheet_engine',
            toolName: 'proformaBalanceSheetCalculations.calculateProformaBalanceSheet',
            executedAt: nowIso,
            durationMs,
            status: !bsAllBalanced || bsProj.baseCase.maxDER > 4.0 ? 'warning' : 'success',
            summary: `Neraca Basis T-1 (${bsProj.baseYear}) → ${bsProj.baseCase.years.length} Thn: ${bsAllBalanced ? 'Seimbang 100% (Δ = Rp 0)' : `Selisih maks. Rp ${Math.round(bsMaxDiscrepancy).toLocaleString('id-ID')}`} · CCC ${bsProj.baseCase.avgCCC} hari · Maks. DER ${bsProj.baseCase.maxDER.toFixed(2)}x (PMK 169 ≤ 4,00x) · Min CR ${bsProj.baseCase.minCurrentRatio.toFixed(2)}x.`,
          },
          {
            toolId: 'proforma_engine',
            toolName: 'proFormaEngine.buildProFormaModel',
            executedAt: nowIso,
            durationMs,
            status: hasCritical ? 'error' : hasWarn ? 'warning' : 'success',
            summary: `${snapshot.proForma.rows.length} tahun proyeksi FCFF; CAGR ${snapshot.proForma.projectedRevenueCagrPct.toFixed(2)}%; Neraca ${snapshot.proForma.allBalanceSheetsBalanced ? 'Seimbang' : 'Tidak Seimbang'}.`,
          },
        ],
        deterministicPayload: {
          valuationYear: snapshot.macroBenchmark.valuationYear,
          baseYearTMinus1: snapshot.proForma.baseYear,
          macroReferenceYearTMinus1: revProj.macroReferenceYear,
          projectionPeriod:
            snapshot.proForma.rows.length > 0
              ? `${snapshot.proForma.rows[0].year} (T) s.d. ${snapshot.proForma.rows[snapshot.proForma.rows.length - 1].year}`
              : '-',
          revenueProjectionModule: {
            isPassiveEntity: revProj.isPassiveEntity,
            baseYear: revProj.baseYear,
            baseRevenue: revProj.baseRevenue,
            historicalRevenueMetrics: {
              cagrAllPct: revProj.historicalMetrics.cagrAll,
              cagr3YrPct: revProj.historicalMetrics.cagr3Yr,
              latestYoYPct: revProj.historicalMetrics.latestYoY,
              historicalYears: revProj.historicalYears,
            },
            drivers: {
              method: revProj.drivers.method,
              selectedPreset: revProj.drivers.selectedPreset,
              selectedSectorId: revProj.drivers.selectedSectorId,
              selectedSectorName: revProj.drivers.selectedSectorName,
              sectorGrowthRateBasisTMinus1Pct: revProj.drivers.sectorGrowthRate,
              inflationRatePct: revProj.drivers.inflationRate,
              industryPremiumDiscountPct: revProj.drivers.industryPremiumDiscount,
              optimisticSpreadPct: revProj.drivers.optimisticSpread,
              pessimisticSpreadPct: revProj.drivers.pessimisticSpread,
              meanReversion: revProj.drivers.meanReversion,
              terminalGrowthTargetPct: revProj.drivers.terminalGrowthTarget,
              growthRatesBasePct: revProj.drivers.growthRatesBase,
            },
            cagr5YearPct: revProj.cagr5Year,
            totalRevenue5Year: revProj.totalRevenue5Year,
            projectionRows: revProj.projectionRows,
            taxAuditTrailSummary: revProj.taxAuditTrail.kesimpulanDefensibilitas,
          },
          proFormaIncomeModule: {
            baseYear: incProj.baseYear,
            baseRevenue: incProj.baseRevenue,
            isPassiveEntity: Boolean(incProj.historicalBaseline.isPassiveEntity),
            historicalBaseline: {
              avgCogsPercent: incProj.historicalBaseline.avgCogsPercent,
              avgGrossMarginPct: incProj.historicalBaseline.avgGrossMargin,
              avgSellingPercent: incProj.historicalBaseline.avgSellingPercent,
              avgAdminPercent: incProj.historicalBaseline.avgAdminPercent,
              avgOpexPercent: incProj.historicalBaseline.avgOpexPercent,
              avgEbitMarginPct: incProj.historicalBaseline.avgEbitMargin,
              avgNetMarginPct: incProj.historicalBaseline.avgNetMargin,
              avgEffectiveTaxRatePct: incProj.historicalBaseline.avgEffectiveTaxRate,
              baseYearActuals: incProj.historicalBaseline.baseYearActuals ?? null,
            },
            driversConfig: incProj.driversConfig,
            baseCaseSummary: {
              cagr5YearRevenuePct: incProj.baseCase.cagr5YearRevenue,
              cagr5YearNetIncomePct: incProj.baseCase.cagr5YearNetIncome,
              avgGrossMarginPct: incProj.baseCase.avgGrossMargin,
              avgEbitdaMarginPct: incProj.baseCase.avgEbitdaMargin,
              avgEbitMarginPct: incProj.baseCase.avgEbitMargin,
              avgNetMarginPct: incProj.baseCase.avgNetMargin,
              total5YearRevenue: incProj.baseCase.total5YearRevenue,
              total5YearGrossProfit: incProj.baseCase.total5YearGrossProfit,
              total5YearOpex: incProj.baseCase.total5YearOpex,
              total5YearEBITDA: incProj.baseCase.total5YearEBITDA,
              total5YearEBIT: incProj.baseCase.total5YearEBIT,
              total5YearOtherIncome: incProj.baseCase.total5YearOtherIncome,
              total5YearInterestExpense: incProj.baseCase.total5YearInterestExpense,
              total5YearEBT: incProj.baseCase.total5YearEBT,
              total5YearFiscalCorrection: incProj.baseCase.total5YearFiscalCorrection,
              total5YearPhKP: incProj.baseCase.total5YearPhKP,
              total5YearTax: incProj.baseCase.total5YearTax,
              total5YearNetIncome: incProj.baseCase.total5YearNetIncome,
            },
            baseCaseYearly: incProj.baseCase.years.map((y) => ({
              label: y.label,
              yearNumber: y.yearNumber,
              revenue: y.revenue,
              grossProfit: y.grossProfit,
              grossProfitMarginPct: y.grossProfitMargin,
              totalOpex: y.totalOpex,
              depreciationExpense: y.depreciationExpense,
              ebitda: y.ebitda,
              ebitdaMarginPct: y.ebitdaMargin,
              operatingIncomeEBIT: y.operatingIncomeEBIT,
              ebitMarginPct: y.ebitMargin,
              otherIncome: y.otherIncome,
              interestExpense: y.interestExpense,
              earningsBeforeTaxEBT: y.earningsBeforeTaxEBT,
              fiscalCorrection: y.fiscalCorrection,
              taxableIncomePhKP: y.taxableIncomePhKP,
              corporateTaxExpense: y.corporateTaxExpense,
              effectiveTaxRatePct: y.effectiveTaxRate,
              netIncome: y.netIncome,
              netProfitMarginPct: y.netProfitMargin,
            })),
            scenarioComparison: {
              pessimistic: {
                avgGrossMarginPct: incProj.pessimistic.avgGrossMargin,
                avgEbitdaMarginPct: incProj.pessimistic.avgEbitdaMargin,
                avgEbitMarginPct: incProj.pessimistic.avgEbitMargin,
                avgNetMarginPct: incProj.pessimistic.avgNetMargin,
                total5YearNetIncome: incProj.pessimistic.total5YearNetIncome,
              },
              baseCase: {
                avgGrossMarginPct: incProj.baseCase.avgGrossMargin,
                avgEbitdaMarginPct: incProj.baseCase.avgEbitdaMargin,
                avgEbitMarginPct: incProj.baseCase.avgEbitMargin,
                avgNetMarginPct: incProj.baseCase.avgNetMargin,
                total5YearNetIncome: incProj.baseCase.total5YearNetIncome,
              },
              optimistic: {
                avgGrossMarginPct: incProj.optimistic.avgGrossMargin,
                avgEbitdaMarginPct: incProj.optimistic.avgEbitdaMargin,
                avgEbitMarginPct: incProj.optimistic.avgEbitMargin,
                avgNetMarginPct: incProj.optimistic.avgNetMargin,
                total5YearNetIncome: incProj.optimistic.total5YearNetIncome,
              },
            },
            kluTypicalMarginRange: {
              grossMarginRangePct: snapshot.macroBenchmark.klu.typicalGrossMarginRange,
              ebitdaMarginRangePct: snapshot.macroBenchmark.klu.typicalEbitdaMarginRange,
            },
          },
          proFormaBalanceSheetModule: {
            baseYear: bsProj.baseYear,
            useNwcSafetyGuard: bsProj.useNwcSafetyGuard,
            historicalWorkingCapitalBaselines: bsProj.historicalWorkingCapitalBaselines,
            configs: {
              workingCapital: bsProj.workingCapitalConfig,
              fixedAssets: bsProj.fixedAssetsConfig,
              financing: bsProj.financingConfig,
            },
            baseCaseSummary: {
              cagrTotalAktivaPct: bsProj.baseCase.cagrTotalAktiva,
              cagrTotalEkuitasPct: bsProj.baseCase.cagrTotalEkuitas,
              avgDSO: bsProj.baseCase.avgDSO,
              avgDIO: bsProj.baseCase.avgDIO,
              avgDPO: bsProj.baseCase.avgDPO,
              avgCCC: bsProj.baseCase.avgCCC,
              maxDER: bsProj.baseCase.maxDER,
              pmk169Compliant: bsProj.baseCase.maxDER <= 4.0,
              minCurrentRatio: bsProj.baseCase.minCurrentRatio,
              allYearsBalanced: bsAllBalanced,
              maxDiscrepancyRp: bsMaxDiscrepancy,
            },
            baseCaseYearly: bsAllYears.map((y) => ({
              label: y.label,
              yearNumber: y.yearNumber,
              kasDanSetaraKas: y.kasDanSetaraKas,
              piutangUsaha: y.piutangUsaha,
              persediaan: y.persediaan,
              totalAktivaLancar: y.totalAktivaLancar,
              asetTetapBersih: y.asetTetapBersih,
              totalAktiva: y.totalAktiva,
              hutangUsaha: y.hutangUsaha,
              hutangBankJangkaPendek: y.hutangBankJangkaPendek,
              totalKewajibanLancar: y.totalKewajibanLancar,
              hutangBankJangkaPanjang: y.hutangBankJangkaPanjang,
              totalKewajiban: y.totalKewajiban,
              modalSaham: y.modalSaham,
              saldoLaba: y.saldoLaba,
              dividenTahunIni: y.dividenTahunIni,
              ekuitasLainLain: y.ekuitasLainLain,
              totalEkuitas: y.totalEkuitas,
              totalKewajibanDanEkuitas: y.totalKewajibanDanEkuitas,
              selisihNeraca: y.selisihNeraca,
              neracaSeimbang: y.neracaSeimbang,
              capex: y.capex,
              depreciation: y.depreciation,
              nwcOperational: y.nwcOperational,
              deltaNWC: y.deltaNWC,
              deltaNWCMethod: y.deltaNWCMethod ?? 'standard',
              nwcToEbitRatioPct: y.nwcToEbitRatio ?? 0,
              cashConversionCycle: y.cashConversionCycle,
              operatingCashFlow: y.operatingCashFlow,
              investingCashFlow: y.investingCashFlow,
              financingCashFlow: y.financingCashFlow,
              currentRatio: y.currentRatio,
              debtToEquityRatio: y.debtToEquityRatio,
              isDerCompliant: y.isDerCompliant,
              returnOnEquityPct: y.returnOnEquity,
            })),
            taxAuditTrail: {
              pmk169DERAnalysis: bsProj.taxAuditTrail.pmk169DERAnalysis,
              pmk172WorkingCapitalAudit: bsProj.taxAuditTrail.pmk172WorkingCapitalAudit,
              spi330ConsistencyValidation: bsProj.taxAuditTrail.spi330ConsistencyValidation,
              liquiditySolvencyConclusion: bsProj.taxAuditTrail.liquiditySolvencyConclusion,
              checklistItems: bsProj.taxAuditTrail.checklistItems,
            },
          },
          assumptions: snapshot.effectiveStage3Assumptions,
          projectedRevenueCagrPct: snapshot.proForma.projectedRevenueCagrPct,
          avgProjectedEbitdaMarginPct: snapshot.proForma.avgProjectedEbitdaMarginPct,
          allBalanceSheetsBalanced: snapshot.proForma.allBalanceSheetsBalanced,
          proFormaRows: snapshot.proForma.rows,
          validationChecks: snapshot.proForma.validationChecks,
          sectorGrowthPct: snapshot.macroBenchmark.valuationMacro.sectorGrowthPct,
        },
      };
    }
    case 4: {
      const b = snapshot.stage4Bundle;
      const wf = b.waterfall;
      const dcf = b.dcfModel;
      const weightSum =
        snapshot.effectiveStage4Inputs.weightDcfPct +
        snapshot.effectiveStage4Inputs.weightMultiplesPct +
        snapshot.effectiveStage4Inputs.weightNavPct;
      const hasWeightWarning =
        b.resolvedConfig.activeApproachMode === 'reconciled' && Math.abs(weightSum - 100) > 0.01;
      const hasTvWarning = b.activeDcfSummary.terminalValuePctOfTotal > 85;
      return {
        snapshot,
        trace: [
          {
            toolId: 'dcf_valuation_engine',
            toolName: 'dcfValuationCalculations.calculateFullValuationModel',
            executedAt: nowIso,
            durationMs,
            status: hasWeightWarning || hasTvWarning ? 'warning' : 'success',
            summary: `4A (${b.baseApproachLabel}): WACC ${dcf.waccBreakdown.wacc.toFixed(2)}% / Ke ${dcf.waccBreakdown.costOfEquityKe.toFixed(2)}% (Basis T-1 ${dcf.baseYear}) · Indikasi Ekuitas 100% Rp ${Math.round(b.baseIndicatedEquity100Pct).toLocaleString('id-ID')}.`,
          },
          {
            toolId: 'dloc_dlom_waterfall_engine',
            toolName: 'dlocCalculations + dlomCalculations + Waterfall',
            executedAt: nowIso,
            durationMs,
            status: wf.isFloorSptActive ? 'warning' : 'success',
            summary: `4B Waterfall (${b.activeBenchmark.kodeGrid}/${b.activeBenchmark.kodeMnemonic}): DLOC ${wf.step2DlocPctApplied.toFixed(2)}% · DLOM ${wf.step3DlomPctApplied.toFixed(2)}% (Efektif -${wf.totalEffectiveDiscountPct.toFixed(2)}%) → FMV 100% Rp ${Math.round(wf.step3FinalFairValueOfEquity).toLocaleString('id-ID')} · Rp ${Math.round(wf.step4ValuePerSharePostDiscounts).toLocaleString('id-ID')}/lbr.`,
          },
        ],
        deterministicPayload: {
          valuationYear: snapshot.macroBenchmark.valuationYear,
          macroReferenceYearTMinus1: snapshot.macroBenchmark.macroReferenceYear,
          isPassiveZeroSales: b.isPassiveZeroSales,
          shareStructureFromIdentity: {
            legalEntityType: project.metadata.legalEntityType,
            totalSharesOutstanding: wf.totalShares,
            sharesOwnedOrTransferred: wf.sharesTransferred,
            ownershipTransferredPct: Number(wf.ownershipPct.toFixed(2)),
            parValuePerShare: project.metadata.parValuePerShare,
            totalPaidUpCapital: wf.totalShares * project.metadata.parValuePerShare,
            acquisitionCostBasis: project.metadata.acquisitionCostBasis,
            acquisitionCostPerShare: project.metadata.acquisitionCostPerShare,
          },
          part4A_BaseValuation: {
            activeApproachMode: b.resolvedConfig.activeApproachMode,
            baseApproachLabel: b.baseApproachLabel,
            activeDcfMethod: b.resolvedConfig.activeMethod,
            activeScenario: b.resolvedConfig.activeScenario,
            waccBreakdown: dcf.waccBreakdown,
            discountRateConfig: dcf.discountRateConfig,
            terminalValueConfig: dcf.terminalValueConfig,
            macroReferenceTMinus1: {
              gdpGrowthNationalPct: snapshot.macroBenchmark.valuationMacro.gdpGrowthNationalPct,
              inflationPct: snapshot.macroBenchmark.valuationMacro.inflationPct,
              govtBond10YPct: snapshot.macroBenchmark.valuationMacro.govtBond10YPct,
              damodaranErpRatingPct: snapshot.macroBenchmark.damodaranErpRatingPct,
            },
            cashFlow5Years: dcf.cashFlowYears.map((cf) => ({
              label: cf.label,
              revenue: cf.revenue,
              ebit: cf.ebit,
              netIncome: cf.netIncome,
              nopat: cf.nopat,
              depreciation: cf.depreciation,
              capex: cf.capex,
              deltaNWC: cf.deltaNWC,
              deltaNWCMethod: cf.deltaNWCMethod ?? 'standard',
              fcff: cf.fcff,
              pvFCFF: cf.pvFCFF,
              netBorrowing: cf.netBorrowing,
              fcfe: cf.fcfe,
              pvFCFE: cf.pvFCFE,
            })),
            fcffSummary: dcf.fcffValuation,
            fcfeSummary: dcf.fcfeValuation,
            ntavDetails: b.ntavDetails,
            multiMethodDetails: b.multiMethodDetails,
            weightSumPct: weightSum,
            baseIndicatedEquity100Pct: b.baseIndicatedEquity100Pct,
            sensitivityHighlights: {
              discountRatesPct: b.activeSensitivity.discountRates,
              growthRatesPct: b.activeSensitivity.growthRates,
              minEquityValue: Math.min(
                ...b.activeSensitivity.cells.flat().map((c) => c.indicativeEquityValue)
              ),
              maxEquityValue: Math.max(
                ...b.activeSensitivity.cells.flat().map((c) => c.indicativeEquityValue)
              ),
            },
            taxAuditChecklist: dcf.taxAuditTrail.armLengthChecklist,
          },
          part4B_DlocDlomAndWaterfall: {
            objectProfile: {
              jenisPerusahaan: b.effectiveJenisPerusahaan,
              sahamYangDinilai: b.effectiveSahamYangDinilai,
              pengendalian: b.effectivePengendalian,
              kodeGrid: b.activeBenchmark.kodeGrid,
              kodeMnemonic: b.activeBenchmark.kodeMnemonic,
              rangeDlocAcuan: b.activeBenchmark.rangeDlocPcDisplay,
              rangeDlomAcuan: b.activeBenchmark.rangeDlomDisplay,
            },
            discountSourceMode: b.resolvedConfig.useManualDiscountOverride
              ? 'manual_override'
              : 'questionnaire_matrix',
            dlocModule: {
              applied: wf.applyDloc,
              totalScore: b.dlocResult.totalScore,
              maxScore: b.dlocResult.maxScore,
              rangeMinPct: b.dlocResult.rangeMinPct,
              rangeMaxPct: b.dlocResult.rangeMaxPct,
              questionnairePct: b.dlocResult.nilaiDlocFinalPct,
              appliedPct: wf.step2DlocPctApplied,
              factors: b.resolvedConfig.dlocFactors.map((f) => ({
                no: f.no,
                faktor: f.faktor,
                selected: f.selectedLabel,
                score: f.score,
              })),
            },
            dlomModule: {
              applied: wf.applyDlom,
              totalScore: b.dlomResult.totalScore,
              maxScore: b.dlomResult.maxScore,
              rangeMinPct: b.dlomResult.rangeMinPct,
              rangeMaxPct: b.dlomResult.rangeMaxPct,
              questionnairePct: b.dlomResult.nilaiDlomFinalPct,
              appliedPct: wf.step3DlomPctApplied,
              factors: b.resolvedConfig.dlomFactors.map((f) => ({
                no: f.no,
                faktor: f.faktor,
                selected: f.selectedLabel,
                score: f.score,
              })),
            },
            waterfallSummary: {
              step1BaseEquity100Pct: wf.step1BaseEquity100Pct,
              step1ValuePerSharePreDiscounts: wf.step1ValuePerSharePreDiscounts,
              step2DlocPctApplied: wf.step2DlocPctApplied,
              step2DlocDiscountRp: wf.step2DlocDiscountRp,
              step2MarketableMinorityValue: wf.step2MarketableMinorityValue,
              step3DlomPctApplied: wf.step3DlomPctApplied,
              step3DlomDiscountRp: wf.step3DlomDiscountRp,
              totalEffectiveDiscountPct: wf.totalEffectiveDiscountPct,
              step3FinalFairValueOfEquity: wf.step3FinalFairValueOfEquity,
              step4ValuePerSharePostDiscounts: wf.step4ValuePerSharePostDiscounts,
              step4TransferredSharesValue: wf.step4TransferredSharesValue,
              isFloorSptActive: wf.isFloorSptActive,
              floorValuePerShare: wf.floorValuePerShare,
              priceToBookRatioPostDiscount: snapshot.valuation.priceToBookRatio,
            },
          },
        },
      };
    }
    case 5: {
      const tr = snapshot.taxResult;
      return {
        snapshot,
        trace: [
          {
            toolId: 'tax_capital_gain_engine',
            toolName: 'taxCapitalGainEngine + taxCalculations.calculateTaxLiability',
            executedAt: nowIso,
            durationMs,
            status: tr.potentialTaxUnderpayment > 0 ? 'warning' : 'success',
            summary: `FMV Porsi Dialihkan Rp ${Math.round(tr.fairMarketValueTransferred).toLocaleString('id-ID')} (${tr.ownershipTransferredPct.toFixed(2)}%) · Capital Gain FMV Rp ${Math.round(tr.capitalGainBasedOnFmv).toLocaleString('id-ID')} · Estimasi PPh Rp ${Math.round(tr.estimatedPphBasedOnFmv).toLocaleString('id-ID')} (Tarif Ef. ${tr.effectiveTaxRatePct.toFixed(2)}%) · Potensi Koreksi PPh Rp ${Math.round(tr.potentialTaxUnderpayment).toLocaleString('id-ID')}.`,
          },
        ],
        deterministicPayload: {
          valuationYear: snapshot.macroBenchmark.valuationYear,
          lastSptYearTMinus1: snapshot.macroBenchmark.macroReferenceYear,
          taxpayerIdentity: {
            taxpayerName: project.metadata.taxpayerName,
            taxpayerNpwp: project.metadata.taxpayerNpwp,
            taxpayerCategory: project.stage5.inputs.taxpayerCategory,
            taxSubjectType: tr.taxSubjectType,
            companyName: project.metadata.companyName,
            companyNpwp: project.metadata.npwp,
            legalEntityType: project.metadata.legalEntityType,
            transactionDate: project.metadata.transactionDate,
          },
          shareStructureFromIdentity: {
            totalSharesOutstanding: snapshot.valuation.totalIssuedShares,
            sharesOwnedOrTransferred: project.metadata.sharesOwnedOrTransferred,
            sharesEvaluatedInStage5: project.stage5.inputs.sharesTransferred,
            ownershipTransferredPct: Number(tr.ownershipTransferredPct.toFixed(2)),
            parValuePerShare: project.metadata.parValuePerShare,
            bookValuePerShareTMinus1: Math.round(snapshot.valuation.bookValuePerShare),
            acquisitionCostBasis: tr.bookValueBasisUsed,
            acquisitionCostPerShareUsed: tr.acquisitionCostPerShareUsed,
          },
          stage4PostDiscountValuationLink: {
            activeApproachMode: snapshot.valuation.activeApproachMode ?? 'dcf',
            activeDcfMethod: snapshot.valuation.activeDcfMethod ?? 'FCFF',
            dlocPctApplied: snapshot.valuation.dlocPctApplied ?? 0,
            dlomPctApplied: snapshot.valuation.dlomPctApplied ?? 0,
            totalEffectiveDiscountPct: snapshot.valuation.totalEffectiveDiscountPct ?? 0,
            isFloorSptActive: Boolean(snapshot.valuation.isFloorSptActive),
            finalFairMarketValueEquity100Pct: snapshot.valuation.finalFairMarketValueEquity,
            fairValuePerSharePostDlocDlom: snapshot.valuation.fairValuePerShare,
            fairValueTransferredPortion: snapshot.valuation.fairValueTransferredPortion,
          },
          stage5Inputs: project.stage5.inputs,
          stage5DeterministicResult: {
            fairValuePerShareUsed: tr.fairValuePerShareUsed,
            reportedPricePerShareUsed: tr.reportedPricePerShareUsed,
            acquisitionCostPerShareUsed: tr.acquisitionCostPerShareUsed,
            valuationGapPerShare: tr.valuationGapPerShare,
            gainPerShareBasedOnFmv: tr.gainPerShareBasedOnFmv,
            gainPerShareReported: tr.gainPerShareReported,
            gainPercentageBasedOnFmvPct: Number(tr.gainPercentageBasedOnFmv.toFixed(2)),
            fairMarketValueTransferred: tr.fairMarketValueTransferred,
            reportedTransactionValue: tr.reportedTransactionValue,
            valuationGapAmount: tr.valuationGapAmount,
            valuationGapPct: Number(tr.valuationGapPct.toFixed(2)),
            totalAcquisitionCost: tr.totalAcquisitionCost,
            sellingCosts: project.stage5.inputs.sellingCosts,
            capitalGainReported: tr.capitalGainReported,
            capitalGainBasedOnFmv: tr.capitalGainBasedOnFmv,
            isGainBasedOnFmv: tr.isGainBasedOnFmv,
            taxBaseUsed: tr.taxBaseUsed,
            corporateTaxRatePct: tr.corporateTaxRatePct,
            isArticle31EEligible: tr.isArticle31EEligible,
            individualScheme: tr.individualScheme,
            effectiveTaxRatePct: Number(tr.effectiveTaxRatePct.toFixed(2)),
            estimatedPphReported: tr.estimatedPphReported,
            estimatedPphBasedOnFmv: tr.estimatedPphBasedOnFmv,
            potentialTaxUnderpayment: tr.potentialTaxUnderpayment,
            bracketsProgressionFmv: tr.bracketsProgressionFmv,
            taxRuleReference: tr.taxRuleReference,
            taxRegimeExplanation: tr.taxRegimeExplanation,
            taxAuditNarrative: tr.taxAuditNarrative,
          },
        },
      };
    }
    case 6: {
      const draft = buildDeterministicReportDraft({
        project,
        historicalMetrics: snapshot.historicalMetrics,
        macroBenchmark: snapshot.macroBenchmark,
        costOfCapital: snapshot.costOfCapital,
        proForma: snapshot.proForma,
        valuation: snapshot.valuation,
        taxResult: snapshot.taxResult,
      });
      return {
        snapshot,
        trace: [
          {
            toolId: 'report_assembler',
            toolName: 'reportBuilder.buildDeterministicReportDraft',
            executedAt: nowIso,
            durationMs,
            status: 'success',
            summary: `Konsolidasi ${draft.sections.length} bab laporan dari seluruh hasil deterministik Tahap 1–5.`,
          },
        ],
        deterministicPayload: {
          companyMetadata: project.metadata,
          reportHeader: {
            reportNumber: project.stage6.reportNumber,
            valuationDate: project.stage6.valuationDate,
            valuationPurpose: project.stage6.valuationPurpose,
            appraiserTeam: project.stage6.appraiserTeam,
            pmk79Pasal5: {
              jenisNilaiCode: project.metadata.pmk79JenisNilaiCode,
              jenisNilaiOfficialText: project.metadata.pmk79JenisNilaiText,
              penggunaanHasilCode: project.metadata.pmk79PenggunaanHasilCode,
              penggunaanHasilOfficialText: project.metadata.pmk79PenggunaanHasilText,
            },
          },
          historicalLatest: snapshot.historicalMetrics[snapshot.historicalMetrics.length - 1] ?? null,
          macroSummary: {
            klu: snapshot.macroBenchmark.klu.code + ' - ' + snapshot.macroBenchmark.klu.name,
            valuationMacro: snapshot.macroBenchmark.valuationMacro,
            companyRevenueCagrPct: snapshot.macroBenchmark.companyRevenueCagrPct,
          },
          proFormaSummary: {
            projectedRevenueCagrPct: snapshot.proForma.projectedRevenueCagrPct,
            avgProjectedEbitdaMarginPct: snapshot.proForma.avgProjectedEbitdaMarginPct,
            finalYearRow: snapshot.proForma.rows[snapshot.proForma.rows.length - 1] ?? null,
          },
          valuationSummary: {
            waccPct: snapshot.valuation.waccPct,
            dcfEquityValue: snapshot.valuation.dcfEquityValue,
            multiplesBlendedEquityValue: snapshot.valuation.multiplesBlendedEquityValue,
            adjustedNavEquityValue: snapshot.valuation.adjustedNavEquityValue,
            finalFairMarketValueEquity: snapshot.valuation.finalFairMarketValueEquity,
            totalIssuedShares: snapshot.valuation.totalIssuedShares,
            parValuePerShare: snapshot.valuation.parValuePerShare,
            bookValuePerShare: snapshot.valuation.bookValuePerShare,
            fairValuePerShare: snapshot.valuation.fairValuePerShare,
            sharesTransferred: snapshot.valuation.sharesTransferred,
            ownershipTransferredPct: snapshot.valuation.ownershipTransferredPct,
            fairValueTransferredPortion: snapshot.valuation.fairValueTransferredPortion,
          },
          taxSummary: snapshot.taxResult,
        },
      };
    }
  }
}
