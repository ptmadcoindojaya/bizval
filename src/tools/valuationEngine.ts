import {
  ComputedYearMetrics,
  HistoricalYearRecord,
  ProFormaYearRow,
  ValuationInputs,
  ValuationResult,
} from '../types/valuation';

/**
 * Modular Deterministic Valuation Engine.
 * Exposes structured DCF (FCFF), Market Multiples, Adjusted NAV, Weighting, DLOM/Control Premium,
 * and WACC vs Terminal Growth Sensitivity Matrix.
 * Custom formulas from external valuation modules can replace or extend `computeValuation`.
 */
export function computeValuation(params: {
  historicalYears: HistoricalYearRecord[];
  historicalMetrics: ComputedYearMetrics[];
  proFormaRows: ProFormaYearRow[];
  effectiveTaxRatePct: number;
  terminalGrowthRatePct: number;
  inputs: ValuationInputs;
  parValuePerShare?: number;
  sharesTransferred?: number;
}): ValuationResult {
  const {
    historicalYears,
    historicalMetrics,
    proFormaRows,
    effectiveTaxRatePct,
    terminalGrowthRatePct,
    inputs,
    parValuePerShare = 0,
    sharesTransferred = 0,
  } = params;

  const latestHist = historicalYears[historicalYears.length - 1];
  const latestMetric = historicalMetrics[historicalMetrics.length - 1];

  const costOfEquityPct =
    inputs.riskFreeRatePct +
    inputs.betaLevered * inputs.equityRiskPremiumPct +
    inputs.sizePremiumPct +
    inputs.specificCompanyRiskPct;

  const costOfDebtAfterTaxPct = inputs.costOfDebtPreTaxPct * (1 - effectiveTaxRatePct / 100);
  const wDebt = Math.max(0, Math.min(100, inputs.targetDebtWeightPct)) / 100;
  const wEquity = 1 - wDebt;
  const waccPct = costOfEquityPct * wEquity + costOfDebtAfterTaxPct * wDebt;

  const netDebt = latestHist && latestMetric
    ? latestMetric.totalUtangBerbunga - latestHist.balanceSheet.kasDanSetaraKas
    : 0;

  const computeDcfEquityForParams = (waccOverridePct: number, gOverridePct: number): {
    pvExplicit: number;
    tv: number;
    pvTv: number;
    ev: number;
    eq: number;
  } => {
    const r = Math.max(0.01, waccOverridePct / 100);
    const g = gOverridePct / 100;
    const n = proFormaRows.length;
    if (n === 0) return { pvExplicit: 0, tv: 0, pvTv: 0, ev: 0, eq: 0 };

    let pvExplicit = 0;
    proFormaRows.forEach((row, idx) => {
      pvExplicit += row.fcff / Math.pow(1 + r, idx + 1);
    });

    const lastRow = proFormaRows[n - 1];
    let tv = 0;
    if (inputs.terminalMethod === 'exit_multiple') {
      tv = Math.max(0, lastRow.ebitda) * inputs.exitEvEbitdaMultiple;
    } else {
      const denom = Math.max(0.015, r - g);
      tv = (lastRow.fcff * (1 + g)) / denom;
    }

    const pvTv = tv / Math.pow(1 + r, n);
    const ev = pvExplicit + pvTv;
    const eq = Math.max(0, ev - netDebt);
    return { pvExplicit, tv, pvTv, ev, eq };
  };

  const dcfBase = computeDcfEquityForParams(waccPct, terminalGrowthRatePct);

  // Market Multiples Approach (using latest historical metric as verifiable tax baseline)
  const latestNetIncome = latestMetric ? Math.max(0, latestMetric.labaBersih) : 0;
  const latestEbitda = latestMetric ? Math.max(0, latestMetric.ebitda) : 0;
  const bookEquityLatest = latestMetric ? latestMetric.totalEkuitas : 0;

  const multiplesPerValue = latestNetIncome * inputs.peerPerMultiple;
  const multiplesPbvValue = Math.max(0, bookEquityLatest) * inputs.peerPbvMultiple;
  const multiplesEvEbitdaEquityValue = Math.max(0, latestEbitda * inputs.peerEvEbitdaMultiple - netDebt);

  const validMultiples = [multiplesPerValue, multiplesPbvValue, multiplesEvEbitdaEquityValue].filter((v) => v > 0);
  const multiplesBlendedEquityValue =
    validMultiples.length > 0
      ? validMultiples.reduce((a, b) => a + b, 0) / validMultiples.length
      : 0;

  // Asset Approach: Adjusted Net Asset Value (NAV)
  const adjustedNavEquityValue = Math.max(
    0,
    bookEquityLatest +
      inputs.fixedAssetRevaluationAdjustment +
      inputs.nonOperatingAssetAdjustment -
      inputs.contingentLiabilityAdjustment
  );

  // Weighted Reconciliation
  const weightSum = inputs.weightDcfPct + inputs.weightMultiplesPct + inputs.weightNavPct;
  const normDcf = weightSum > 0 ? inputs.weightDcfPct / weightSum : 0.5;
  const normMult = weightSum > 0 ? inputs.weightMultiplesPct / weightSum : 0.35;
  const normNav = weightSum > 0 ? inputs.weightNavPct / weightSum : 0.15;

  const indicatedEquityBeforeAdj =
    dcfBase.eq * normDcf + multiplesBlendedEquityValue * normMult + adjustedNavEquityValue * normNav;

  const controlAdjustmentAmount = indicatedEquityBeforeAdj * (inputs.controlPremiumPct / 100);
  const afterControl = indicatedEquityBeforeAdj + controlAdjustmentAmount;
  const dlomAdjustmentAmount = -afterControl * (inputs.dlomPct / 100);
  const finalFairMarketValueEquity = Math.max(0, afterControl + dlomAdjustmentAmount);

  const shares = Math.max(1, inputs.totalIssuedShares);
  const fairValuePerShare = finalFairMarketValueEquity / shares;
  const safeParValuePerShare = Math.max(0, parValuePerShare);
  const bookValuePerShare = bookEquityLatest / shares;
  const priceToBookRatio = bookEquityLatest > 0 ? finalFairMarketValueEquity / bookEquityLatest : 0;
  const safeSharesTransferred = Math.max(0, Math.min(shares, sharesTransferred));
  const ownershipTransferredPct = (safeSharesTransferred / shares) * 100;
  const fairValueTransferredPortion = safeSharesTransferred * fairValuePerShare;

  // Sensitivity Matrix (5 WACC steps x 5 Terminal Growth steps)
  const waccSteps = [-1.0, -0.5, 0, 0.5, 1.0].map((d) => Number((waccPct + d).toFixed(2)));
  const gSteps = [-1.0, -0.5, 0, 0.5, 1.0].map((d) => Number(Math.max(1.0, terminalGrowthRatePct + d).toFixed(2)));

  const sensitivityMatrix = waccSteps.map((w) => ({
    waccPct: w,
    valuesByGrowth: gSteps.map((g) => {
      const sim = computeDcfEquityForParams(w, g);
      const blended =
        sim.eq * normDcf + multiplesBlendedEquityValue * normMult + adjustedNavEquityValue * normNav;
      const adj = blended * (1 + inputs.controlPremiumPct / 100) * (1 - inputs.dlomPct / 100);
      return { terminalGrowthPct: g, equityValue: Math.max(0, adj) };
    }),
  }));

  return {
    costOfEquityPct,
    costOfDebtAfterTaxPct,
    waccPct,
    pvExplicitFcff: dcfBase.pvExplicit,
    terminalValue: dcfBase.tv,
    pvTerminalValue: dcfBase.pvTv,
    dcfEnterpriseValue: dcfBase.ev,
    netDebt,
    dcfEquityValue: dcfBase.eq,
    multiplesPerValue,
    multiplesPbvValue,
    multiplesEvEbitdaEquityValue,
    multiplesBlendedEquityValue,
    bookEquityLatest,
    adjustedNavEquityValue,
    indicatedEquityBeforeAdj,
    controlAdjustmentAmount,
    dlomAdjustmentAmount,
    finalFairMarketValueEquity,
    fairValuePerShare,
    totalIssuedShares: shares,
    parValuePerShare: safeParValuePerShare,
    bookValuePerShare,
    priceToBookRatio,
    sharesTransferred: safeSharesTransferred,
    ownershipTransferredPct,
    fairValueTransferredPortion,
    sensitivityMatrix,
  };
}
