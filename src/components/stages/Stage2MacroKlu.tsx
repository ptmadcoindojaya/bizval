import React, { useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Globe,
  RefreshCw,
  RotateCcw,
  Scale,
  SlidersHorizontal,
} from 'lucide-react';
import { CostOfCapitalConfig, ValuationProject } from '../../types/valuation';
import { MacroBenchmarkComparison } from '../../tools/macroKluRegistry';
import { evaluateSe2ChecklistSummary } from '../../data/se2Pj2026BusinessMatrix';
import { Stage2Se2ClassificationTab } from './Stage2Se2ClassificationTab';
import { Stage2DiskontoMichaelTab } from './Stage2DiskontoMichaelTab';
import {
  Stage2ComparisonRow,
  Stage2CostOfCapitalResult,
  getDefaultCostOfCapitalConfig,
} from '../../tools/costOfCapitalEngine';
import { formatIdr, formatNumber, formatPct } from '../../utils/formatters';

interface Stage2MacroKluProps {
  project: ValuationProject;
  benchmark: MacroBenchmarkComparison;
  costOfCapital: Stage2CostOfCapitalResult;
  onChangeProject: (updater: (prev: ValuationProject) => ValuationProject) => void;
  onEditIdentity: () => void;
  onSyncMacroToValuation: () => void;
}

const COMPARISON_GROUPS: Array<{
  id: Stage2ComparisonRow['group'];
  title: string;
}> = [
  { id: 'beta', title: '1. Risiko Sistematis & Struktur Modal (Beta Objek vs Damodaran)' },
  {
    id: 'cost_of_capital',
    title: '2. Biaya Modal & Pendanaan (Ke, Kd & WACC vs SBN 10Y, SEKI I.26 & ERP/CRP)',
  },
  {
    id: 'growth_margin',
    title: '3. Pertumbuhan & Profitabilitas (Objek vs PDB Nasional, SEKI VII.2 & Benchmark KLU)',
  },
];

export const Stage2MacroKlu: React.FC<Stage2MacroKluProps> = ({
  project,
  benchmark,
  costOfCapital,
  onChangeProject,
  onEditIdentity,
  onSyncMacroToValuation,
}) => {
  const [activeTab, setActiveTab] = useState<
    'macro_wacc' | 'se2_classification' | 'diskonto_michael'
  >('macro_wacc');
  const { klu, valuationMacro } = benchmark;
  const meta = project.metadata;
  const se2Summary = evaluateSe2ChecklistSummary(project.stage2.se2Classification);
  const cfg: CostOfCapitalConfig = {
    ...getDefaultCostOfCapitalConfig(
      project.stage4.inputs.sizePremiumPct,
      project.stage4.inputs.specificCompanyRiskPct
    ),
    ...(project.stage2.costOfCapitalConfig ?? {}),
  };

  const hasAnyCostOverride = Boolean(
    cfg.capitalStructureSource === 'manual' ||
      cfg.kdSource === 'manual' ||
      cfg.erpBasis === 'cds' ||
      cfg.corporateTaxRatePct !== undefined ||
      cfg.riskFreeRateOverridePct !== undefined ||
      cfg.erpOverridePct !== undefined ||
      cfg.unleveredBetaOverride !== undefined ||
      cfg.betaLeveredOverride !== undefined ||
      cfg.kdPreTaxOverridePct !== undefined
  );

  const updateCostConfig = (patch: Partial<CostOfCapitalConfig>) => {
    onChangeProject((prev) => {
      const currentCfg: CostOfCapitalConfig = {
        ...getDefaultCostOfCapitalConfig(
          prev.stage4.inputs.sizePremiumPct,
          prev.stage4.inputs.specificCompanyRiskPct
        ),
        ...(prev.stage2.costOfCapitalConfig ?? {}),
        ...patch,
      };
      return {
        ...prev,
        stage2: {
          ...prev.stage2,
          costOfCapitalConfig: currentCfg,
        },
        stage3: {
          assumptions: {
            ...prev.stage3.assumptions,
            ...(currentCfg.corporateTaxRatePct !== undefined
              ? { effectiveTaxRatePct: currentCfg.corporateTaxRatePct }
              : {}),
          },
        },
        stage4: {
          inputs: {
            ...prev.stage4.inputs,
            sizePremiumPct: currentCfg.sizePremiumPct,
            specificCompanyRiskPct: currentCfg.specificCompanyRiskPct,
          },
        },
      };
    });
  };

  const handleResetCostOverrides = () => {
    onChangeProject((prev) => ({
      ...prev,
      stage2: {
        ...prev.stage2,
        costOfCapitalConfig: {
          erpBasis: 'rating',
          kdSource: 'seki_ki',
          capitalStructureSource: 'historical_t_minus_1',
          sizePremiumPct: 2.25,
          specificCompanyRiskPct: 1.5,
          autoSyncToStages3And4: true,
        },
      },
    }));
  };

  const chartSeries = benchmark.historicalSeries
    .filter((s) => s.companyRevGrowthPct !== null)
    .map((s) => ({
      year: String(s.year),
      perusahaan: Number((s.companyRevGrowthPct ?? 0).toFixed(2)),
      sektorSeki: Number(s.sectorGrowthPct.toFixed(2)),
      pdbNasional: Number(s.nationalGdpGrowthPct.toFixed(2)),
    }));

  const positionLabel = (pos: MacroBenchmarkComparison['grossMarginPosition']) => {
    if (pos === 'di_atas_sektor') return 'Di atas rentang sektor';
    if (pos === 'di_bawah_sektor') return 'Di bawah rentang sektor';
    return 'Dalam rentang wajar sektor';
  };

  const parseOptionalNumber = (raw: string): number | undefined => {
    if (raw.trim() === '') return undefined;
    const n = Number(raw);
    return Number.isNaN(n) ? undefined : n;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Analisis Makroekonomi, SEKI, Damodaran &amp; Biaya Modal (Basis T-1)
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-3xl">
            Pemetaan indikator makro (SEKI BI VII.2 &amp; I.26, SBN 10Y) dan Damodaran basis T-1 (
            <span className="num font-medium text-slate-800">{benchmark.macroReferenceYear}</span>),
            serta kalkulasi Beta Objek (Hamada), Ke, Kd, dan WACC.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onSyncMacroToValuation}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Simpan &amp; Kunci ke Tahap 3 &amp; 4
          </button>
        </div>
      </div>

      {/* Stage 2 Sub-Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div
          role="tablist"
          aria-label="Sub-bagian Tahap 2"
          className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'macro_wacc'}
            onClick={() => setActiveTab('macro_wacc')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'macro_wacc'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            Makro, SEKI, Damodaran &amp; Biaya Modal
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'se2_classification'}
            onClick={() => setActiveTab('se2_classification')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'se2_classification'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            Kategori &amp; Kondisi (SE-2/PJ/2026)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'diskonto_michael'}
            onClick={() => setActiveTab('diskonto_michael')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'diskonto_michael'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" />
            Diskonto Michael
            {costOfCapital.activeMethod === 'diskonto_michael' && (
              <span className="ml-0.5 px-1.5 py-0.5 text-[10px] font-semibold rounded bg-emerald-100 text-emerald-800">
                Aktif
              </span>
            )}
          </button>
        </div>

        <div className="text-xs text-slate-500 flex items-center gap-2 whitespace-nowrap">
          <span>
            SE-2/PJ/2026:{' '}
            <strong className="text-slate-800">
              {se2Summary.category.code} &middot; Kondisi {se2Summary.condition.conditionNumber}
            </strong>
          </span>
          <span aria-hidden="true">&middot;</span>
          <span className="font-medium text-blue-700">{se2Summary.selectedApproach}</span>
          <span aria-hidden="true">&middot;</span>
          <span className="num">
            Ceklis {se2Summary.checkedCount}/{se2Summary.totalItems}
          </span>
        </div>
      </div>

      {activeTab === 'se2_classification' ? (
        <Stage2Se2ClassificationTab
          project={project}
          benchmark={benchmark}
          onChangeProject={onChangeProject}
        />
      ) : activeTab === 'diskonto_michael' ? (
        <Stage2DiskontoMichaelTab
          project={project}
          costOfCapital={costOfCapital}
          onChangeProject={onChangeProject}
        />
      ) : (
        <>
      {/* Synced KLU / SEKI / Damodaran Strip */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-blue-700" />
              <h2 className="text-sm font-semibold text-slate-900">
                Profil KLU &amp; Sinkronisasi Sektor (Basis T-1:{' '}
                <span className="num text-blue-700">{benchmark.macroReferenceYear}</span>, Tahun
                Penilaian T: <span className="num">{benchmark.valuationYear}</span>)
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Rujukan makro SEKI dan Damodaran menggunakan realisasi penuh tahun{' '}
              <span className="num font-medium text-slate-700">{benchmark.macroReferenceYear}</span>{' '}
              (T-1).
            </p>
          </div>

          <button
            type="button"
            onClick={onEditIdentity}
            className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Ubah KLU / Override SEKI &amp; Damodaran
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-4 p-3 bg-slate-50 border border-slate-200 rounded-md">
            <div className="text-xs text-slate-500">Kode KLU DJP</div>
            <div className="text-xs font-semibold text-slate-900 mt-0.5">
              <span className="num text-blue-700 mr-1.5">{klu.code}</span>
              {klu.name}
            </div>
          </div>

          <div className="md:col-span-3 p-3 bg-slate-50 border border-slate-200 rounded-md">
            <div className="text-xs text-slate-500">
              SEKI Tabel VII.1/VII.2 {meta.sekiSectorOverride ? '(Manual)' : '(Auto)'}
            </div>
            <div className="text-xs font-semibold text-slate-900 mt-0.5 truncate" title={benchmark.sekiSectorName}>
              <span className="num text-slate-500 mr-1">#{benchmark.sekiSectorId}</span>
              {benchmark.sekiSectorName}
            </div>
          </div>

          <div className="md:col-span-3 p-3 bg-slate-50 border border-slate-200 rounded-md">
            <div className="text-xs text-slate-500">
              Sektor Damodaran {meta.damodaranSectorOverride ? '(Manual)' : '(Auto)'}
            </div>
            <div className="text-xs font-semibold text-slate-900 mt-0.5 truncate" title={benchmark.damodaranSector}>
              {benchmark.damodaranSector}
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Override Pertumbuhan Sektor (%)
            </label>
            <input
              type="number"
              step="0.1"
              value={valuationMacro.sectorGrowthPct}
              onChange={(e) =>
                onChangeProject((prev) => ({
                  ...prev,
                  stage2: {
                    ...prev.stage2,
                    macroOverride: {
                      ...(prev.stage2.macroOverride ?? {}),
                      sectorGrowthPct: Number(e.target.value),
                    },
                  },
                }))
              }
              className="w-full h-10 px-3 text-sm num border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>
      </div>

      {/* Macro + SEKI + Damodaran Indicators Strip (Strictly Basis T-1) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">
            PDB Riil Sektor SEKI (Basis T-1: <span className="num">{benchmark.macroReferenceYear}</span>)
          </div>
          <div className="num text-lg font-semibold text-blue-700 mt-1">
            {formatPct(valuationMacro.sectorGrowthPct)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            PDB Nasional: <span className="num font-medium text-slate-800">{formatPct(valuationMacro.gdpGrowthNationalPct)}</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">
            Inflasi IHK &amp; Kurs USD/IDR (<span className="num">{benchmark.macroReferenceYear}</span>)
          </div>
          <div className="num text-lg font-semibold text-slate-900 mt-1">
            {formatPct(valuationMacro.inflationPct)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Rata-rata Kurs: <span className="num font-medium text-slate-800">Rp {formatNumber(valuationMacro.usdIdrAvg)}</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">
            SBN 10Y (Rf) &amp; ERP Indonesia (<span className="num">{benchmark.macroReferenceYear}</span>)
          </div>
          <div className="num text-lg font-semibold text-slate-900 mt-1">
            {formatPct(valuationMacro.govtBond10YPct)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            ERP Rating: <span className="num font-medium text-slate-800">{formatPct(benchmark.damodaranErpRatingPct)}</span> &middot; CDS:{' '}
            <span className="num font-medium text-slate-800">{formatPct(benchmark.damodaranErpCdsPct)}</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">
            Beta Damodaran &amp; Kredit I.26 (<span className="num">{benchmark.damodaranBeta?.year ?? benchmark.macroReferenceYear}</span>)
          </div>
          <div className="num text-lg font-semibold text-slate-900 mt-1">
            {(benchmark.damodaranBeta?.unleveredBetaCash ?? klu.unleveredBeta).toFixed(2)}
            <span className="text-xs font-normal text-slate-500 ml-1">βU (cash)</span>
          </div>
          <div className="text-xs text-slate-500 mt-1">
            KI Bank Umum: <span className="num font-medium text-slate-800">{formatPct(benchmark.sekiLendingRateKiPct)}</span> &middot; BI:{' '}
            <span className="num font-medium text-slate-800">{formatPct(valuationMacro.biRatePct)}</span>
          </div>
        </div>
      </div>

      {/* Deterministic Cost of Capital: Re-levered Beta (Hamada), Ke, Kd After-Tax & WACC */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-blue-700 shrink-0" />
              <h2 className="text-sm font-semibold text-slate-900">
                Perhitungan Deterministik Beta Objek (Hamada), Ke, Kd &amp; WACC (Basis T-1:{' '}
                <span className="num">{costOfCapital.referenceYear}</span>)
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Dihitung dari struktur utang/ekuitas Lampiran 8A{' '}
              {costOfCapital.hasHistoricalTMinus1Data
                ? `tahun ${costOfCapital.historicalBaseYearUsed}`
                : '(menunggu input Tahap 1, menggunakan bobot target sementara)'}{' '}
              dan data rujukan T-1, dengan opsi override manual penilai.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={costOfCapital.autoSyncToStages3And4}
                onChange={(e) =>
                  updateCostConfig({ autoSyncToStages3And4: e.target.checked })
                }
                className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span className="font-medium">Otomatis pakai di Tahap 3 &amp; 4</span>
            </label>

            {hasAnyCostOverride && (
              <button
                type="button"
                onClick={handleResetCostOverrides}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Override
              </button>
            )}
          </div>
        </div>

        {/* 4 Key Calculated Outputs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-md">
            <div className="text-xs text-slate-500">Beta Objek (Re-levered βL)</div>
            <div className="num text-xl font-semibold text-slate-900 mt-1">
              {costOfCapital.appliedLeveredBeta.toFixed(2)}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {costOfCapital.isBetaOverridden ? 'Override Manual' : 'Hamada'} &middot; βU{' '}
              <span className="num font-medium text-slate-700">
                {costOfCapital.appliedUnleveredBeta.toFixed(2)}
              </span>
            </div>
          </div>

          <div className="p-4 bg-slate-50 border border-slate-200 rounded-md">
            <div className="text-xs text-slate-500">Cost of Equity (Ke, CAPM)</div>
            <div className="num text-xl font-semibold text-blue-700 mt-1">
              {formatPct(costOfCapital.costOfEquityPct)}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Rf <span className="num">{costOfCapital.riskFreeRatePct.toFixed(2)}%</span> + βL&times;ERP +
              SCRP <span className="num">{(costOfCapital.sizePremiumPct + costOfCapital.specificCompanyRiskPct).toFixed(2)}%</span>
            </div>
          </div>

          <div className="p-4 bg-slate-50 border border-slate-200 rounded-md">
            <div className="text-xs text-slate-500">Cost of Debt (Kd Setelah Pajak)</div>
            <div className="num text-xl font-semibold text-slate-900 mt-1">
              {formatPct(costOfCapital.costOfDebtAfterTaxPct)}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Pre-Tax <span className="num font-medium text-slate-700">{costOfCapital.costOfDebtPreTaxPct.toFixed(2)}%</span>{' '}
              &middot; Tax Shield <span className="num">-{costOfCapital.taxShieldBenefitPct.toFixed(2)}%</span>
            </div>
          </div>

          <div className="p-4 bg-slate-900 text-white rounded-md">
            <div className="text-xs text-slate-300">WACC (Tingkat Diskonto DCF)</div>
            <div className="num text-xl font-semibold mt-1">
              {formatPct(costOfCapital.waccPct)}
            </div>
            <div className="text-xs text-slate-300 mt-1">
              We <span className="num">{costOfCapital.appliedWePct.toFixed(1)}%</span> &middot; Wd{' '}
              <span className="num">{costOfCapital.appliedWdPct.toFixed(1)}%</span> &middot; +
              <span className="num">{costOfCapital.waccSpreadOverRfPct.toFixed(2)}</span> pp vs Rf
            </div>
          </div>
        </div>

        {/* Formula & Lampiran 8A T-1 Capital Structure Audit Strip */}
        <div className="p-3.5 bg-slate-50/80 border border-slate-200 rounded-md space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-slate-700">
              <span className="font-semibold text-slate-900">Formula Hamada:</span>{' '}
              <span className="num text-slate-800">{costOfCapital.hamadaFormulaString}</span>
              {costOfCapital.isBetaOverridden && (
                <span className="text-amber-700 font-medium ml-2">
                  (Override aktif: βL = {costOfCapital.appliedLeveredBeta.toFixed(2)})
                </span>
              )}
            </div>
            <div className="text-slate-600">
              {costOfCapital.hasHistoricalTMinus1Data ? (
                <>
                  Neraca 8A (<span className="num font-medium text-slate-900">{costOfCapital.historicalBaseYearUsed}</span>):
                  Utang Berbunga <span className="num font-medium text-slate-900">{formatIdr(costOfCapital.interestBearingDebtTMinus1, true)}</span>{' '}
                  &middot; Ekuitas <span className="num font-medium text-slate-900">{formatIdr(costOfCapital.totalEquityTMinus1, true)}</span>{' '}
                  &middot; D/E <span className="num font-medium text-slate-900">{costOfCapital.historicalDebtToEquityPct.toFixed(1)}%</span>
                </>
              ) : (
                <span className="text-amber-700">
                  Data Neraca 8A T-1 belum diinput di Tahap 1; menggunakan struktur modal manual/target.
                </span>
              )}
            </div>
          </div>

          <div
            className={`flex items-start gap-2 pt-2 border-t border-slate-200 ${
              costOfCapital.pmk169Compliant ? 'text-slate-600' : 'text-amber-800'
            }`}
          >
            {costOfCapital.pmk169Compliant ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
            )}
            <span className="leading-relaxed">{costOfCapital.taxShieldNote}</span>
          </div>
        </div>

        {/* Manual Parameter & Override Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs pt-1">
          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Sumber Struktur Modal (Wd / We)
            </label>
            <select
              value={cfg.capitalStructureSource}
              onChange={(e) =>
                updateCostConfig({
                  capitalStructureSource: e.target.value as CostOfCapitalConfig['capitalStructureSource'],
                })
              }
              className="w-full h-9 px-2.5 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="historical_t_minus_1">
                Historis 8A T-1 (Wd {costOfCapital.historicalWdPct.toFixed(1)}%)
              </option>
              <option value="manual">Override Manual Bobot Utang (Wd %)</option>
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Bobot Utang Wd (%) {cfg.capitalStructureSource === 'historical_t_minus_1' ? '(Auto 8A)' : '(Manual)'}
            </label>
            <input
              type="number"
              step="0.5"
              min={0}
              max={90}
              disabled={cfg.capitalStructureSource === 'historical_t_minus_1' && costOfCapital.hasHistoricalTMinus1Data}
              value={
                cfg.capitalStructureSource === 'manual' || !costOfCapital.hasHistoricalTMinus1Data
                  ? (cfg.debtWeightOverridePct ?? costOfCapital.appliedWdPct)
                  : costOfCapital.historicalWdPct
              }
              onChange={(e) =>
                updateCostConfig({
                  capitalStructureSource: 'manual',
                  debtWeightOverridePct: Number(e.target.value),
                })
              }
              className="w-full h-9 px-2.5 num bg-white disabled:bg-slate-100 disabled:text-slate-600 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Tarif PPh Badan Berlaku (%)
            </label>
            <input
              type="number"
              step="0.5"
              min={0}
              max={50}
              value={costOfCapital.corporateTaxRatePct}
              onChange={(e) =>
                updateCostConfig({
                  corporateTaxRatePct: Number(e.target.value),
                })
              }
              className="w-full h-9 px-2.5 num border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Override Beta Levered (βL, opsional)
            </label>
            <input
              type="number"
              step="0.02"
              min={0.1}
              placeholder={`Auto Hamada: ${costOfCapital.computedReleveredBeta.toFixed(2)}`}
              value={cfg.betaLeveredOverride ?? ''}
              onChange={(e) =>
                updateCostConfig({
                  betaLeveredOverride: parseOptionalNumber(e.target.value),
                })
              }
              className="w-full h-9 px-2.5 num border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Basis ERP Damodaran ({costOfCapital.referenceYear})
            </label>
            <select
              value={cfg.erpBasis}
              onChange={(e) =>
                updateCostConfig({
                  erpBasis: e.target.value as CostOfCapitalConfig['erpBasis'],
                  erpOverridePct: undefined,
                })
              }
              className="w-full h-9 px-2.5 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="rating">
                Rating Sovereign ({benchmark.damodaranErpRatingPct.toFixed(2)}%)
              </option>
              <option value="cds">
                CDS Spread ({benchmark.damodaranErpCdsPct.toFixed(2)}%)
              </option>
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Sumber Cost of Debt (Kd Pre-Tax)
            </label>
            <select
              value={cfg.kdSource}
              onChange={(e) => {
                const nextSource = e.target.value as CostOfCapitalConfig['kdSource'];
                updateCostConfig({
                  kdSource: nextSource,
                  kdPreTaxOverridePct:
                    nextSource === 'manual' ? costOfCapital.costOfDebtPreTaxPct : undefined,
                });
              }}
              className="w-full h-9 px-2.5 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="seki_ki">
                SEKI I.26 Kredit Investasi ({costOfCapital.sekiKiRatePct.toFixed(2)}%)
              </option>
              <option value="seki_kmk">
                SEKI I.26 Kredit Modal Kerja ({costOfCapital.sekiKmkRatePct.toFixed(2)}%)
              </option>
              <option value="implied_8a" disabled={costOfCapital.impliedKdPreTaxFrom8APct === null}>
                Implied Laba Rugi 8A (
                {costOfCapital.impliedKdPreTaxFrom8APct !== null
                  ? `${costOfCapital.impliedKdPreTaxFrom8APct.toFixed(2)}%`
                  : 'N/A'}
                )
              </option>
              <option value="manual">Override Manual Kd Pre-Tax (%)</option>
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              Size Premium (%) &middot; Specific Risk (%)
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                step="0.25"
                min={0}
                aria-label="Size Premium (%)"
                value={cfg.sizePremiumPct}
                onChange={(e) => updateCostConfig({ sizePremiumPct: Number(e.target.value) })}
                className="w-full h-9 px-2 num border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <input
                type="number"
                step="0.25"
                min={0}
                aria-label="Specific Company Risk (%)"
                value={cfg.specificCompanyRiskPct}
                onChange={(e) =>
                  updateCostConfig({ specificCompanyRiskPct: Number(e.target.value) })
                }
                className="w-full h-9 px-2 num border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              {cfg.kdSource === 'manual'
                ? 'Manual Kd Pre-Tax (%)'
                : 'Override Rf SBN 10Y (%, opsional)'}
            </label>
            {cfg.kdSource === 'manual' ? (
              <input
                type="number"
                step="0.1"
                min={0}
                value={cfg.kdPreTaxOverridePct ?? costOfCapital.costOfDebtPreTaxPct}
                onChange={(e) =>
                  updateCostConfig({
                    kdSource: 'manual',
                    kdPreTaxOverridePct: Number(e.target.value),
                  })
                }
                className="w-full h-9 px-2.5 num border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            ) : (
              <input
                type="number"
                step="0.05"
                min={0}
                placeholder={`Auto SBN 10Y: ${benchmark.valuationMacro.govtBond10YPct.toFixed(2)}%`}
                value={cfg.riskFreeRateOverridePct ?? ''}
                onChange={(e) =>
                  updateCostConfig({
                    riskFreeRateOverridePct: parseOptionalNumber(e.target.value),
                  })
                }
                className="w-full h-9 px-2.5 num border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            )}
          </div>
        </div>
      </section>

      {/* Structured Comparison Table: Object (T-1) vs External Benchmarks (SEKI, SBN, Damodaran, KLU) */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Scale className="w-4 h-4 text-blue-700 shrink-0" />
              <h2 className="text-sm font-semibold text-slate-900">
                Matriks Perbandingan Objek Penilaian vs Acuan Eksternal (Basis T-1:{' '}
                <span className="num">{costOfCapital.referenceYear}</span>)
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Komparasi Beta objek, biaya modal (Ke/Kd/WACC), pertumbuhan, dan margin terhadap
              acuan eksternal T-1.
            </p>
          </div>
          <div className="text-xs text-slate-500">
            Acuan Tahun Penilaian T: <span className="num font-semibold text-slate-900">{costOfCapital.valuationYear}</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <th className="py-2.5 px-4 font-medium min-w-[210px]">Indikator Perbandingan</th>
                <th className="py-2.5 px-4 font-medium min-w-[175px]">Objek Penilaian (T-1)</th>
                <th className="py-2.5 px-4 font-medium min-w-[195px]">Acuan Eksternal (T-1)</th>
                <th className="py-2.5 px-4 font-medium whitespace-nowrap">Selisih / Posisi</th>
                <th className="py-2.5 px-4 font-medium min-w-[240px]">Catatan Evaluasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {COMPARISON_GROUPS.map((group) => {
                const rows = costOfCapital.comparisonRows.filter((r) => r.group === group.id);
                return (
                  <React.Fragment key={group.id}>
                    <tr className="bg-slate-100/80 text-slate-800 font-semibold">
                      <td colSpan={5} className="py-2 px-4">
                        {group.title}
                      </td>
                    </tr>
                    {rows.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/70 align-top">
                        <td className="py-3 px-4 font-medium text-slate-900">{row.indicator}</td>
                        <td className="py-3 px-4 num font-semibold text-slate-900">
                          {row.objectValueLabel}
                        </td>
                        <td className="py-3 px-4 num text-slate-700">
                          {row.externalBenchmarkLabel}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`num font-semibold ${
                              row.status === 'favorable'
                                ? 'text-emerald-700'
                                : row.status === 'caution'
                                  ? 'text-amber-700'
                                  : 'text-slate-600'
                            }`}
                          >
                            {row.spreadLabel}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-600 leading-relaxed">
                          {row.interpretation}
                        </td>
                      </tr>
                    ))}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Deterministic Recommendations Bridge for Stage 3 & Stage 4 */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 space-y-2">
          <div className="text-xs font-semibold text-slate-900">
            Rekomendasi Asumsi Awal menuju Tahap 3 (Pro-Forma) &amp; Tahap 4 (Valuasi)
          </div>
          <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
            {costOfCapital.stage3And4Recommendations.notes.map((note, idx) => (
              <li key={idx} className="leading-relaxed">
                {note}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Growth Chart & Benchmark Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
          <h3 className="text-sm font-semibold text-slate-900">
            Korelasi Pertumbuhan Pendapatan Perusahaan vs Sektor SEKI &amp; PDB Nasional (%)
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Membandingkan tren pendapatan historis Lampiran 8A terhadap pertumbuhan riil SEKI Tabel VII.2
          </p>

          {chartSeries.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-500 py-12">
              Muat minimal 2 tahun data Lampiran 8A pada Tahap 1 untuk menampilkan grafik korelasi pertumbuhan.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartSeries} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="year" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis unit="%" tick={{ fontSize: 11, fill: '#475569' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#cbd5e1',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line
                    type="monotone"
                    dataKey="perusahaan"
                    name="Pendapatan Perusahaan (%)"
                    stroke="#1d4ed8"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="sektorSeki"
                    name={`SEKI #${benchmark.sekiSectorId} (%)`}
                    stroke="#0f766e"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="pdbNasional"
                    name="PDB Nasional (%)"
                    stroke="#64748b"
                    strokeDasharray="4 4"
                    strokeWidth={1.75}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Benchmark Historis vs SEKI &amp; Damodaran (Basis T-1: <span className="num">{benchmark.macroReferenceYear}</span>)
          </h3>

          <div className="divide-y divide-slate-200 text-xs">
            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-slate-600">CAGR Pendapatan Historis</span>
              <span className="num font-semibold text-slate-900">
                {formatPct(benchmark.companyRevenueCagrPct)}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-slate-600">Rata-rata Pertumbuhan Sektor SEKI</span>
              <span className="num font-semibold text-slate-900">
                {formatPct(benchmark.avgSectorGrowthPct)}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-slate-600">Spread Outperformance</span>
              <span
                className={`num font-semibold ${
                  (benchmark.growthOutperformancePct ?? 0) >= 0 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {benchmark.growthOutperformancePct !== null
                  ? `${benchmark.growthOutperformancePct >= 0 ? '+' : ''}${formatPct(benchmark.growthOutperformancePct)}`
                  : '-'}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-2">
              <div>
                <div className="text-slate-600">Gross Margin Rata-rata</div>
                <div className="text-slate-500">
                  Rentang Sektor: {klu.typicalGrossMarginRange[0]}%–{klu.typicalGrossMarginRange[1]}%
                </div>
              </div>
              <div className="text-right">
                <div className="num font-semibold text-slate-900">
                  {formatPct(benchmark.avgCompanyGrossMarginPct)}
                </div>
                <div className="text-slate-500">{positionLabel(benchmark.grossMarginPosition)}</div>
              </div>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-2">
              <div>
                <div className="text-slate-600">EBITDA Margin Rata-rata</div>
                <div className="text-slate-500">
                  Rentang Sektor: {klu.typicalEbitdaMarginRange[0]}%–{klu.typicalEbitdaMarginRange[1]}%
                </div>
              </div>
              <div className="text-right">
                <div className="num font-semibold text-slate-900">
                  {formatPct(benchmark.avgCompanyEbitdaMarginPct)}
                </div>
                <div className="text-slate-500">{positionLabel(benchmark.ebitdaMarginPosition)}</div>
              </div>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-slate-600">Sovereign Rating &amp; CRP Indonesia</span>
              <span className="num font-medium text-slate-900">
                {benchmark.sovereignRating} &middot; CRP {formatPct(benchmark.damodaranCrpRatingPct)}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-slate-600">Kredit Modal Kerja / Investasi (SEKI I.26)</span>
              <span className="num font-medium text-slate-900">
                {formatPct(benchmark.sekiLendingRateKmkPct)} / {formatPct(benchmark.sekiLendingRateKiPct)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Macro Drivers & Analyst Qualitative Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 mb-2">
              Faktor Penggerak Utama Sektor ({benchmark.sekiSectorName})
            </h3>
            <ul className="space-y-2 text-xs text-slate-700 list-disc pl-4">
              {klu.macroDrivers.map((d, i) => (
                <li key={i} className="leading-relaxed">
                  {d}
                </li>
              ))}
            </ul>
          </div>
          <div className="pt-3 border-t border-slate-200">
            <h4 className="text-xs font-semibold text-slate-900 mb-2">Catatan Risiko Perpajakan Sektor</h4>
            <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4">
              {klu.taxRiskNotes.map((r, i) => (
                <li key={i} className="leading-relaxed">
                  {r}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
          <h3 className="text-sm font-semibold text-slate-900 mb-1">
            Catatan Kualitatif Penilai (Konteks Makro &amp; Industri)
          </h3>
          <p className="text-xs text-slate-500 mb-3">
            Tambahkan faktor spesifik Wajib Pajak (kapasitas pabrik, kontrak utama, regulasi khusus) yang
            akan didokumentasikan pada Tahap 2 dan penyusunan draf laporan.
          </p>
          <textarea
            rows={6}
            value={project.stage2.analystMacroNotes}
            onChange={(e) =>
              onChangeProject((prev) => ({
                ...prev,
                stage2: { ...prev.stage2, analystMacroNotes: e.target.value },
              }))
            }
            placeholder="Contoh: Perusahaan memiliki kontrak pasokan jangka panjang dengan 3 prinsipal domestik; eksposur bahan baku impor sekitar 30% dari HPP..."
            className="w-full flex-1 p-3 text-xs bg-slate-50 border border-slate-300 rounded-md focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </div>
        </>
      )}
    </div>
  );
};
