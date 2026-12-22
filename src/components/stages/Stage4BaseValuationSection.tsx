import React, { useState } from 'react';
import {
  BookOpen,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  FileSpreadsheet,
  Info,
  RefreshCw,
  Scale,
  ShieldCheck,
  Sliders,
  AlertTriangle,
} from 'lucide-react';
import {
  Stage4BaseApproachMode,
  Stage4ComputedBundle,
  Stage4SavedConfig,
  ValuationMethod,
  ValuationScenarioName,
} from '../../types/dcfValuation';
import { ValuationInputs, ValuationProject } from '../../types/valuation';
import { Stage2CostOfCapitalResult } from '../../tools/costOfCapitalEngine';
import { MacroBenchmarkComparison } from '../../tools/macroKluRegistry';
import {
  generateValuationMarkdownTable,
  generateValuationTSV,
} from '../../tools/dcfValuationCalculations';
import { formatIdr, formatNumber } from '../../utils/formatters';
import { FormattedNumberInput } from '../common/FormattedNumberInput';

interface Stage4BaseValuationSectionProps {
  project: ValuationProject;
  macroBenchmark: MacroBenchmarkComparison;
  costOfCapital: Stage2CostOfCapitalResult;
  effectiveInputs: ValuationInputs;
  bundle: Stage4ComputedBundle;
  onChangeProject: (updater: (prev: ValuationProject) => ValuationProject) => void;
  onUpdateStage4Config: (updater: (prev: Stage4SavedConfig) => Stage4SavedConfig) => void;
  onProceedTo4B: () => void;
}

type DisplayUnit = 'full' | 'millions' | 'billions';

interface SyncedSliderProps {
  label: string;
  value: number;
  onChange: (val: number) => void;
  min: number;
  max: number;
  step?: number;
  inputMin?: number;
  inputMax?: number;
  unit?: string;
  helperLeft?: string;
  helperRight?: string;
}

const SyncedSlider: React.FC<SyncedSliderProps> = ({
  label,
  value,
  onChange,
  min,
  max,
  step = 0.1,
  inputMin,
  inputMax,
  unit = '%',
  helperLeft,
  helperRight,
}) => {
  const safeVal = Number.isFinite(value) ? value : 0;
  const clamped = Math.min(max, Math.max(min, safeVal));
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-medium text-slate-700 leading-tight">{label}</label>
        <div className="flex items-center gap-1 shrink-0">
          <input
            type="number"
            step={step}
            min={inputMin}
            max={inputMax}
            value={safeVal}
            onChange={(e) => {
              const parsed = parseFloat(e.target.value);
              onChange(Number.isFinite(parsed) ? parsed : 0);
            }}
            className="w-20 h-7 px-2 text-xs num font-semibold text-right border border-slate-300 rounded bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          {unit && <span className="text-xs text-slate-500 min-w-[20px]">{unit}</span>}
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={clamped}
        onChange={(e) => {
          const parsed = parseFloat(e.target.value);
          onChange(Number.isFinite(parsed) ? parsed : 0);
        }}
        className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-700"
      />
      {(helperLeft || helperRight) && (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{helperLeft}</span>
          <span className="num">{helperRight}</span>
        </div>
      )}
    </div>
  );
};

function formatScaled(val: number, unit: DisplayUnit): string {
  if (!Number.isFinite(val)) return '0';
  if (unit === 'billions') {
    return (val / 1_000_000_000).toLocaleString('id-ID', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  if (unit === 'millions') {
    return (val / 1_000_000).toLocaleString('id-ID', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
  }
  return Math.round(val).toLocaleString('id-ID');
}

function formatRpScaled(val: number, unit: DisplayUnit): string {
  const absFormatted = formatScaled(Math.abs(val), unit);
  const suffix = unit === 'billions' ? ' M' : unit === 'millions' ? ' Jt' : '';
  return val < 0 ? `(Rp\u00A0${absFormatted}${suffix})` : `Rp\u00A0${absFormatted}${suffix}`;
}

export const Stage4BaseValuationSection: React.FC<Stage4BaseValuationSectionProps> = ({
  project,
  macroBenchmark,
  costOfCapital,
  effectiveInputs,
  bundle,
  onChangeProject,
  onUpdateStage4Config,
  onProceedTo4B,
}) => {
  const [displayUnit, setDisplayUnit] = useState<DisplayUnit>('millions');
  const [showCalibration, setShowCalibration] = useState(true);
  const [showTerminalAudit, setShowTerminalAudit] = useState(false);
  const [showAuditTrail, setShowAuditTrail] = useState(false);
  const [copiedType, setCopiedType] = useState<'markdown' | 'tsv' | null>(null);

  const {
    resolvedConfig,
    isPassiveZeroSales,
    dcfModel,
    activeDcfSummary,
    activeSensitivity,
    ntavDetails,
    multiMethodDetails,
  } = bundle;

  const isSyncedFromStage2 = Boolean(project.stage2.costOfCapitalConfig?.autoSyncToStages3And4);
  const unitHeaderNote =
    displayUnit === 'billions'
      ? 'dalam Miliar Rp'
      : displayUnit === 'millions'
        ? 'dalam Jutaan Rp'
        : 'dalam Rupiah Penuh';

  const updateStage4Input = <K extends keyof ValuationInputs>(key: K, value: ValuationInputs[K]) => {
    const stage2Keys: Array<keyof ValuationInputs> = [
      'riskFreeRatePct',
      'equityRiskPremiumPct',
      'countryRiskPremiumPct',
      'betaLevered',
      'sizePremiumPct',
      'specificCompanyRiskPct',
      'costOfDebtPreTaxPct',
      'targetDebtWeightPct',
    ];
    onChangeProject((prev) => ({
      ...prev,
      stage2:
        stage2Keys.includes(key) && prev.stage2.costOfCapitalConfig?.autoSyncToStages3And4
          ? {
              ...prev.stage2,
              costOfCapitalConfig: {
                ...prev.stage2.costOfCapitalConfig,
                autoSyncToStages3And4: false,
              },
            }
          : prev.stage2,
      stage4: {
        ...prev.stage4,
        inputs: {
          ...effectiveInputs,
          ...prev.stage4.inputs,
          [key]: value,
        },
      },
    }));
  };

  const updateTerminalGrowth = (gPct: number) => {
    onChangeProject((prev) => ({
      ...prev,
      stage3: {
        ...prev.stage3,
        assumptions: {
          ...prev.stage3.assumptions,
          terminalGrowthRatePct: gPct,
        },
      },
    }));
  };

  const handleResetToStage2 = () => {
    onChangeProject((prev) => ({
      ...prev,
      stage2: {
        ...prev.stage2,
        costOfCapitalConfig: {
          erpBasis: prev.stage2.costOfCapitalConfig?.erpBasis ?? 'rating',
          kdSource: prev.stage2.costOfCapitalConfig?.kdSource ?? 'seki_ki',
          capitalStructureSource:
            prev.stage2.costOfCapitalConfig?.capitalStructureSource ?? 'historical_t_minus_1',
          sizePremiumPct: costOfCapital.sizePremiumPct,
          specificCompanyRiskPct: costOfCapital.specificCompanyRiskPct,
          ...(prev.stage2.costOfCapitalConfig ?? {}),
          autoSyncToStages3And4: true,
        },
      },
      stage4: {
        ...prev.stage4,
        inputs: {
          ...prev.stage4.inputs,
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
        },
      },
    }));
  };

  const handleCopyMarkdown = () => {
    navigator.clipboard.writeText(generateValuationMarkdownTable(dcfModel));
    setCopiedType('markdown');
    setTimeout(() => setCopiedType(null), 2000);
  };

  const handleCopyTSV = () => {
    navigator.clipboard.writeText(generateValuationTSV(dcfModel));
    setCopiedType('tsv');
    setTimeout(() => setCopiedType(null), 2000);
  };

  const weightSum =
    effectiveInputs.weightDcfPct +
    effectiveInputs.weightMultiplesPct +
    effectiveInputs.weightNavPct;

  const hasNwcGuardrail = dcfModel.cashFlowYears.some((y) => y.deltaNWCMethod === 'guardrail');
  const lastCF = dcfModel.cashFlowYears[dcfModel.cashFlowYears.length - 1];
  const terminalSpreadPct = Number(
    (activeDcfSummary.discountRateApplied - dcfModel.terminalValueConfig.longTermGrowthRateG).toFixed(2)
  );

  return (
    <div className="space-y-5">
      {/* 1. Approach Mode & Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-blue-700">
                Bagian 4A · Indikasi Nilai Dasar (100% Ekuitas Pra-Diskon)
              </span>
              {isPassiveZeroSales && (
                <span className="text-xs font-medium px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                  Entitas Pasif (Penjualan T-1 = Rp 0) · Disarankan NTAV
                </span>
              )}
            </div>
            <h3 className="text-base font-bold text-slate-900 mt-0.5">
              Pemilihan Pendekatan, Arus Kas Bebas (FCFF/FCFE) &amp; Nilai Terminal
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Mengintegrasikan proyeksi Laba Rugi &amp; Neraca Tahap 3 ({dcfModel.valuationYear}–
              {dcfModel.valuationYear + 4}) serta biaya modal Tahap 2 pada{' '}
              <strong className="text-slate-800">Basis T-1 ({dcfModel.baseYear})</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5">
              {(['full', 'millions', 'billions'] as DisplayUnit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setDisplayUnit(u)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                    displayUnit === u
                      ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {u === 'full' ? 'Rp Penuh' : u === 'millions' ? 'Jutaan' : 'Miliar'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded-md bg-white hover:bg-slate-50 text-slate-700"
            >
              {copiedType === 'markdown' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedType === 'markdown' ? 'Tersalin' : 'Markdown'}
            </button>
            <button
              type="button"
              onClick={handleCopyTSV}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded-md bg-white hover:bg-slate-50 text-slate-700"
            >
              {copiedType === 'tsv' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
              )}
              {copiedType === 'tsv' ? 'Tersalin' : 'Excel TSV'}
            </button>
          </div>
        </div>

        {/* 3-way Approach Selector */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100">
          {(
            [
              {
                id: 'dcf' as Stage4BaseApproachMode,
                title: 'Pendekatan Pendapatan (DCF)',
                desc: `Arus kas terdiskonto ${resolvedConfig.activeMethod} (${resolvedConfig.activeScenario})`,
                value: activeDcfSummary.indicativeEquityValue,
              },
              {
                id: 'ntav' as Stage4BaseApproachMode,
                title: 'Pendekatan Aset (NTAV)',
                desc: `Net Tangible Asset Value Neraca T-1 (${ntavDetails.t0Year})`,
                value: ntavDetails.navFairEquity100Pct,
              },
              {
                id: 'reconciled' as Stage4BaseApproachMode,
                title: 'Rekonsiliasi Multi-Metode',
                desc: `DCF ${effectiveInputs.weightDcfPct}% · Multiples ${effectiveInputs.weightMultiplesPct}% · NTAV ${effectiveInputs.weightNavPct}%`,
                value: multiMethodDetails.reconciledEquityValue,
              },
            ] as const
          ).map((opt) => {
            const active = resolvedConfig.activeApproachMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  onUpdateStage4Config((prev) => ({ ...prev, activeApproachMode: opt.id }))
                }
                className={`text-left p-3.5 rounded-lg border transition-colors ${
                  active
                    ? 'border-blue-600 bg-blue-50/60 ring-1 ring-blue-600'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">{opt.title}</span>
                  {active && (
                    <span className="text-xs font-semibold text-blue-700">
                      Aktif ke 4B
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">{opt.desc}</p>
                <p className="text-sm font-bold text-slate-900 num whitespace-nowrap mt-2">
                  {formatIdr(opt.value)}
                </p>
              </button>
            );
          })}
        </div>

        {/* Scenario & Method selectors for DCF */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-slate-600">Metode DCF:</span>
              <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5">
                {(['FCFF', 'FCFE'] as ValuationMethod[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() =>
                      onUpdateStage4Config((prev) => ({ ...prev, activeMethod: m }))
                    }
                    className={`px-3 py-1 text-xs font-semibold rounded transition-colors ${
                      resolvedConfig.activeMethod === m
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {m === 'FCFF' ? 'FCFF (WACC)' : 'FCFE (Ke)'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-slate-600">Skenario Tahap 3:</span>
              <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5">
                {(['Pesimistis', 'Base Case', 'Optimistis'] as ValuationScenarioName[]).map(
                  (sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() =>
                        onUpdateStage4Config((prev) => ({ ...prev, activeScenario: sc }))
                      }
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                        resolvedConfig.activeScenario === sc
                          ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {sc}
                    </button>
                  )
                )}
              </div>
            </div>
          </div>

          <div className="text-xs text-slate-600 num flex items-center gap-3">
            <span>
              Ke: <strong className="text-slate-900">{dcfModel.waccBreakdown.costOfEquityKe.toFixed(2)}%</strong>
            </span>
            <span>
              Kd(at): <strong className="text-slate-900">{dcfModel.waccBreakdown.costOfDebtAfterTaxKd.toFixed(2)}%</strong>
            </span>
            <span>
              WACC: <strong className="text-blue-700">{dcfModel.waccBreakdown.wacc.toFixed(2)}%</strong>
            </span>
          </div>
        </div>
      </div>

      {/* 2. Collapsible Calibration Panel (CAPM / WACC / Terminal Value / Non-Op Assets) */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <button
          type="button"
          onClick={() => setShowCalibration((v) => !v)}
          className="w-full px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-left"
        >
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-slate-600" />
            <span className="text-sm font-semibold text-slate-900">
              Kalibrasi Parameter Biaya Modal (WACC/CAPM) &amp; Nilai Terminal (Basis T-1: {dcfModel.baseYear})
            </span>
            <span className="text-xs text-slate-500">
              {isSyncedFromStage2
                ? `(Tersinkron otomatis dari Tahap 2: ${costOfCapital.activeMethodLabel})`
                : '(Override manual aktif)'}
            </span>
          </div>
          {showCalibration ? (
            <ChevronUp className="w-4 h-4 text-slate-500" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500" />
          )}
        </button>

        {showCalibration && (
          <div className="p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <p className="text-xs text-slate-600">
                Ke = Rf ({effectiveInputs.riskFreeRatePct.toFixed(2)}%) + β (
                {effectiveInputs.betaLevered.toFixed(2)}) × ERP (
                {effectiveInputs.equityRiskPremiumPct.toFixed(2)}%)
                {(effectiveInputs.countryRiskPremiumPct ?? 0) > 0 && (
                  <> + CRP ({(effectiveInputs.countryRiskPremiumPct ?? 0).toFixed(2)}%)</>
                )}{' '}
                + SCRP (
                {(effectiveInputs.sizePremiumPct + effectiveInputs.specificCompanyRiskPct).toFixed(2)}%) ={' '}
                <strong className="text-slate-900 num">{dcfModel.waccBreakdown.costOfEquityKe.toFixed(2)}%</strong> ·
                WACC = <strong className="text-blue-700 num">{dcfModel.waccBreakdown.wacc.toFixed(2)}%</strong>
              </p>
              <button
                type="button"
                onClick={handleResetToStage2}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reset ke Acuan Tahap 2 (T-1)
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4">
              <SyncedSlider
                label="Risk-Free Rate (Rf, SBN 10Y)"
                value={effectiveInputs.riskFreeRatePct}
                onChange={(v) => updateStage4Input('riskFreeRatePct', v)}
                min={3}
                max={12}
                step={0.05}
                helperLeft={`SBN 10Y T-1: ${macroBenchmark.valuationMacro.govtBond10YPct.toFixed(2)}%`}
                helperRight="PHEI/BI"
              />
              <SyncedSlider
                label="Equity Risk Premium (MRP/ERP)"
                value={effectiveInputs.equityRiskPremiumPct}
                onChange={(v) => updateStage4Input('equityRiskPremiumPct', v)}
                min={3}
                max={12}
                step={0.05}
                helperLeft={`Damodaran T-1: ${macroBenchmark.damodaranErpRatingPct.toFixed(2)}%`}
                helperRight={macroBenchmark.sovereignRating}
              />
              <SyncedSlider
                label="Beta Ekuitas Re-levered (βL)"
                value={effectiveInputs.betaLevered}
                onChange={(v) => updateStage4Input('betaLevered', v)}
                min={0.3}
                max={2.5}
                step={0.01}
                unit="x"
                helperLeft={`Hamada T-1: ${costOfCapital.computedReleveredBeta.toFixed(2)}x`}
                helperRight={`βU: ${costOfCapital.damodaranUnleveredBeta.toFixed(2)}`}
              />
              <SyncedSlider
                label="Size Premium"
                value={effectiveInputs.sizePremiumPct}
                onChange={(v) => updateStage4Input('sizePremiumPct', v)}
                min={0}
                max={6}
                step={0.05}
                helperLeft="Premi skala entitas non-Tbk"
              />
              <SyncedSlider
                label="Specific Company Risk (SCRP)"
                value={effectiveInputs.specificCompanyRiskPct}
                onChange={(v) => updateStage4Input('specificCompanyRiskPct', v)}
                min={0}
                max={6}
                step={0.05}
                helperLeft="Risiko spesifik perusahaan"
              />
              <SyncedSlider
                label="Cost of Debt Pre-Tax (Kd)"
                value={effectiveInputs.costOfDebtPreTaxPct}
                onChange={(v) => updateStage4Input('costOfDebtPreTaxPct', v)}
                min={4}
                max={18}
                step={0.05}
                helperLeft={`Kd(at): ${dcfModel.waccBreakdown.costOfDebtAfterTaxKd.toFixed(2)}%`}
                helperRight={`SEKI KI: ${macroBenchmark.sekiLendingRateKiPct.toFixed(2)}%`}
              />
              <SyncedSlider
                label="Bobot Utang Struktur Modal (Wd)"
                value={effectiveInputs.targetDebtWeightPct}
                onChange={(v) => updateStage4Input('targetDebtWeightPct', Math.min(95, Math.max(0, v)))}
                min={0}
                max={80}
                step={0.5}
                helperLeft={`Bobot Ekuitas (We): ${(100 - effectiveInputs.targetDebtWeightPct).toFixed(1)}%`}
                helperRight={`Hist. T-1: ${costOfCapital.appliedWdPct.toFixed(1)}%`}
              />

              {/* Terminal Value controls */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 block">
                  Metode Nilai Terminal
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateStage4Input('terminalMethod', 'gordon')}
                    className={`py-1.5 px-2 text-xs font-medium rounded border transition-colors ${
                      effectiveInputs.terminalMethod === 'gordon'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    Gordon Growth (g)
                  </button>
                  <button
                    type="button"
                    onClick={() => updateStage4Input('terminalMethod', 'exit_multiple')}
                    className={`py-1.5 px-2 text-xs font-medium rounded border transition-colors ${
                      effectiveInputs.terminalMethod === 'exit_multiple'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    Exit EV/EBITDA
                  </button>
                </div>
                <p className="text-xs text-slate-500">
                  PDB T-1: {macroBenchmark.valuationMacro.gdpGrowthNationalPct.toFixed(2)}% · Inflasi:{' '}
                  {macroBenchmark.valuationMacro.inflationPct.toFixed(2)}%
                </p>
              </div>

              {effectiveInputs.terminalMethod === 'gordon' ? (
                <SyncedSlider
                  label="Terminal Growth Rate (g)"
                  value={dcfModel.terminalValueConfig.longTermGrowthRateG}
                  onChange={updateTerminalGrowth}
                  min={0}
                  max={7}
                  step={0.1}
                  helperLeft="Ideal ≤ PDB/inflasi jangka panjang"
                  helperRight={`Spread r−g: ${terminalSpreadPct.toFixed(2)}%`}
                />
              ) : (
                <SyncedSlider
                  label="Exit Multiple (EV/EBITDA)"
                  value={effectiveInputs.exitEvEbitdaMultiple}
                  onChange={(v) => updateStage4Input('exitEvEbitdaMultiple', v)}
                  min={2}
                  max={18}
                  step={0.1}
                  unit="x"
                  helperLeft={`Median KLU: ${macroBenchmark.klu.typicalEvEbitdaMedian}x`}
                />
              )}
            </div>

            {/* Non-operating asset input */}
            <div className="pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Aset Non-Operasional (+/- Rp)
                </label>
                <FormattedNumberInput
                  value={effectiveInputs.nonOperatingAssetAdjustment}
                  allowNegative
                  onChange={(val) => updateStage4Input('nonOperatingAssetAdjustment', val)}
                  className="w-full h-8 px-2.5 text-xs text-right"
                />
              </div>
              <div className="md:col-span-2 text-xs text-slate-500">
                {dcfModel.waccBreakdown.taxShieldDeductibilityNote}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3. Conditional NTAV Panel (when NTAV or Reconciled active) */}
      {(resolvedConfig.activeApproachMode === 'ntav' ||
        resolvedConfig.activeApproachMode === 'reconciled') && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Scale className="w-4 h-4 text-slate-600" />
                Pendekatan Aset: Net Tangible Asset Value (NTAV Basis T-1: {ntavDetails.t0Year})
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Rumus: NTAV = (Total Aset Berwujud T-1 ± Penyesuaian Wajar) − (Total Liabilitas T-1 ± Penyesuaian Wajar).
              </p>
            </div>
            <span className="text-sm font-bold text-slate-900 num whitespace-nowrap">
              {formatIdr(ntavDetails.navFairEquity100Pct)}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-3.5 rounded-md bg-slate-50 border border-slate-200 space-y-2">
              <div className="text-xs font-semibold text-slate-700">1. Aset Berwujud (T-1)</div>
              <div className="text-xs space-y-1 text-slate-600">
                <div className="flex justify-between">
                  <span>Aktiva Lancar</span>
                  <span className="num">{formatIdr(ntavDetails.currentAssetsT0)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Aktiva Tetap Bersih</span>
                  <span className="num">{formatIdr(ntavDetails.fixedAssetsNetT0)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Aktiva Tidak Lancar Lain</span>
                  <span className="num">{formatIdr(ntavDetails.otherAssetsT0)}</span>
                </div>
                <div className="flex justify-between text-amber-700">
                  <span>(-) Harta Tidak Berwujud</span>
                  <span className="num">({formatIdr(ntavDetails.intangibleAssetsT0)})</span>
                </div>
                <div className="flex justify-between font-semibold text-slate-900 pt-1 border-t border-slate-200">
                  <span>Aset Berwujud SPT</span>
                  <span className="num">{formatIdr(ntavDetails.tangibleAssetsT0)}</span>
                </div>
              </div>
              <div className="pt-2 border-t border-slate-200">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Penyesuaian Nilai Wajar Aset (+/- Rp)
                </label>
                <FormattedNumberInput
                  value={resolvedConfig.navAssetAdjustment}
                  allowNegative
                  onChange={(val) =>
                    onUpdateStage4Config((prev) => ({
                      ...prev,
                      navAssetAdjustment: val,
                    }))
                  }
                  className="w-full h-8 px-2 text-xs text-right"
                />
              </div>
            </div>

            <div className="p-3.5 rounded-md bg-slate-50 border border-slate-200 space-y-2">
              <div className="text-xs font-semibold text-slate-700">2. Total Liabilitas (T-1)</div>
              <div className="text-xs space-y-1 text-slate-600">
                <div className="flex justify-between">
                  <span>Liabilitas Jangka Pendek</span>
                  <span className="num">{formatIdr(ntavDetails.shortTermLiabT0)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Liabilitas Jangka Panjang</span>
                  <span className="num">{formatIdr(ntavDetails.longTermLiabT0)}</span>
                </div>
                <div className="flex justify-between font-semibold text-slate-900 pt-1 border-t border-slate-200">
                  <span>Total Kewajiban SPT</span>
                  <span className="num">{formatIdr(ntavDetails.totalLiabilitiesT0)}</span>
                </div>
              </div>
              <div className="pt-2 border-t border-slate-200">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Penyesuaian Liabilitas / Kontinjensi (+/- Rp)
                </label>
                <FormattedNumberInput
                  value={resolvedConfig.navLiabilityAdjustment}
                  allowNegative
                  onChange={(val) =>
                    onUpdateStage4Config((prev) => ({
                      ...prev,
                      navLiabilityAdjustment: val,
                    }))
                  }
                  className="w-full h-8 px-2 text-xs text-right"
                />
              </div>
            </div>

            <div className="p-3.5 rounded-md bg-blue-50/50 border border-blue-200 flex flex-col justify-between space-y-2">
              <div>
                <div className="text-xs font-semibold text-blue-900">
                  3. Indikasi Ekuitas NTAV (100%)
                </div>
                <div className="text-lg font-bold text-blue-900 num whitespace-nowrap mt-1">
                  {formatIdr(ntavDetails.navFairEquity100Pct)}
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  Aset Wajar {formatIdr(ntavDetails.adjustedTotalAssets)} − Liabilitas Wajar{' '}
                  {formatIdr(ntavDetails.adjustedTotalLiabilities)}
                </p>
              </div>
              <div className="pt-2 border-t border-blue-200 text-xs flex justify-between text-slate-700">
                <span>NTAV / Lembar (Pra-Diskon):</span>
                <strong className="num">{formatIdr(ntavDetails.navValuePerShare)}</strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. Conditional Multi-Method Reconciliation Panel */}
      {resolvedConfig.activeApproachMode === 'reconciled' && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-slate-900">
                Pembobotan &amp; Rekonsiliasi Multi-Metode (DCF + Multiples Pasar + NTAV)
              </h4>
              <p className="text-xs text-slate-500 mt-0.5">
                Sesuaikan bobot masing-masing pendekatan (total wajib 100%) dan rasio pembanding pasar KLU.
              </p>
            </div>
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded num ${
                Math.abs(weightSum - 100) <= 0.01
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border border-amber-200'
              }`}
            >
              Total Bobot: {weightSum.toFixed(0)}%
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="space-y-3 p-3.5 rounded-md border border-slate-200 bg-slate-50/60">
              <SyncedSlider
                label={`Bobot DCF (${resolvedConfig.activeMethod})`}
                value={effectiveInputs.weightDcfPct}
                onChange={(v) => updateStage4Input('weightDcfPct', Math.max(0, Math.min(100, v)))}
                min={0}
                max={100}
                step={5}
              />
              <div className="text-xs flex justify-between pt-2 border-t border-slate-200">
                <span className="text-slate-600">Indikasi DCF:</span>
                <strong className="num">{formatIdr(multiMethodDetails.dcfEquityValue)}</strong>
              </div>
            </div>

            <div className="space-y-3 p-3.5 rounded-md border border-slate-200 bg-slate-50/60">
              <SyncedSlider
                label="Bobot Pendekatan Pasar (Multiples)"
                value={effectiveInputs.weightMultiplesPct}
                onChange={(v) =>
                  updateStage4Input('weightMultiplesPct', Math.max(0, Math.min(100, v)))
                }
                min={0}
                max={100}
                step={5}
              />
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200">
                <div>
                  <label className="text-[10px] text-slate-500 block">PER (x)</label>
                  <input
                    type="number"
                    step={0.1}
                    value={effectiveInputs.peerPerMultiple}
                    onChange={(e) =>
                      updateStage4Input('peerPerMultiple', Number(e.target.value) || 0)
                    }
                    className="w-full h-7 px-1.5 text-xs num border border-slate-300 rounded bg-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 block">PBV (x)</label>
                  <input
                    type="number"
                    step={0.1}
                    value={effectiveInputs.peerPbvMultiple}
                    onChange={(e) =>
                      updateStage4Input('peerPbvMultiple', Number(e.target.value) || 0)
                    }
                    className="w-full h-7 px-1.5 text-xs num border border-slate-300 rounded bg-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 block">EV/EBITDA</label>
                  <input
                    type="number"
                    step={0.1}
                    value={effectiveInputs.peerEvEbitdaMultiple}
                    onChange={(e) =>
                      updateStage4Input('peerEvEbitdaMultiple', Number(e.target.value) || 0)
                    }
                    className="w-full h-7 px-1.5 text-xs num border border-slate-300 rounded bg-white"
                  />
                </div>
              </div>
              <div className="text-xs flex justify-between pt-1">
                <span className="text-slate-600">Blended Multiples:</span>
                <strong className="num">
                  {formatIdr(multiMethodDetails.multiplesBlendedEquityValue)}
                </strong>
              </div>
            </div>

            <div className="space-y-3 p-3.5 rounded-md border border-slate-200 bg-slate-50/60">
              <SyncedSlider
                label="Bobot Pendekatan Aset (NTAV)"
                value={effectiveInputs.weightNavPct}
                onChange={(v) => updateStage4Input('weightNavPct', Math.max(0, Math.min(100, v)))}
                min={0}
                max={100}
                step={5}
              />
              <div className="text-xs flex justify-between pt-2 border-t border-slate-200">
                <span className="text-slate-600">Indikasi NTAV:</span>
                <strong className="num">{formatIdr(multiMethodDetails.ntavEquityValue)}</strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. 5-Year Cash Flow Projections Table (FCFF & FCFE) */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-slate-900">
              Proyeksi Arus Kas Bebas 5 Tahun (FCFF &amp; FCFE): {dcfModel.scenarioName}
            </h4>
            <p className="text-xs text-slate-500">
              Seluruh angka {unitHeaderNote} · NOPAT = EAT + Beban Bunga × (1 − t) · Diskonto akhir tahun (t = 1..5).
            </p>
          </div>
          {hasNwcGuardrail && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded bg-amber-50 text-amber-800 border border-amber-200">
              <AlertTriangle className="w-3.5 h-3.5" />
              NWC Guardrail Aktif pada ΔNWC
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
                <th className="py-2.5 px-4 text-left font-semibold">Komponen Arus Kas</th>
                {dcfModel.cashFlowYears.map((cf) => (
                  <th key={cf.yearNumber} className="py-2.5 px-3 text-right font-semibold whitespace-nowrap">
                    {cf.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-2 px-4 text-slate-700">Penjualan Bersih (Revenue)</td>
                {dcfModel.cashFlowYears.map((cf) => (
                  <td key={cf.yearNumber} className="py-2 px-3 text-right num text-slate-800">
                    {formatScaled(cf.revenue, displayUnit)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 px-4 text-slate-700">Laba Usaha (EBIT)</td>
                {dcfModel.cashFlowYears.map((cf) => (
                  <td key={cf.yearNumber} className="py-2 px-3 text-right num text-slate-800">
                    {formatScaled(cf.ebit, displayUnit)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 px-4 text-slate-700">Laba Bersih Setelah Pajak (EAT)</td>
                {dcfModel.cashFlowYears.map((cf) => (
                  <td key={cf.yearNumber} className="py-2 px-3 text-right num font-medium text-slate-900">
                    {formatScaled(cf.netIncome, displayUnit)}
                  </td>
                ))}
              </tr>
              <tr className="bg-slate-50/60">
                <td className="py-2 px-4 font-semibold text-slate-800">
                  NOPAT = EAT + Bunga × (1 − t)
                </td>
                {dcfModel.cashFlowYears.map((cf) => (
                  <td key={cf.yearNumber} className="py-2 px-3 text-right num font-semibold text-slate-900">
                    {formatScaled(cf.nopat, displayUnit)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 px-4 text-slate-600">(+) Penyusutan &amp; Amortisasi</td>
                {dcfModel.cashFlowYears.map((cf) => (
                  <td key={cf.yearNumber} className="py-2 px-3 text-right num text-emerald-700">
                    +{formatScaled(cf.depreciation, displayUnit)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 px-4 text-slate-600">(−) Belanja Modal (CapEx)</td>
                {dcfModel.cashFlowYears.map((cf) => (
                  <td key={cf.yearNumber} className="py-2 px-3 text-right num text-red-700">
                    ({formatScaled(cf.capex, displayUnit)})
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 px-4 text-slate-600">(−) Perubahan Modal Kerja (ΔNWC)</td>
                {dcfModel.cashFlowYears.map((cf) => (
                  <td
                    key={cf.yearNumber}
                    className={`py-2 px-3 text-right num ${
                      cf.deltaNWC >= 0 ? 'text-red-700' : 'text-emerald-700'
                    }`}
                    title={cf.nwcWarningMessage}
                  >
                    {cf.deltaNWC >= 0
                      ? `(${formatScaled(cf.deltaNWC, displayUnit)})`
                      : `+${formatScaled(-cf.deltaNWC, displayUnit)}`}
                    {cf.deltaNWCMethod === 'guardrail' && (
                      <span className="ml-1 text-[10px] text-amber-700 font-semibold">*</span>
                    )}
                  </td>
                ))}
              </tr>
              <tr className={resolvedConfig.activeMethod === 'FCFF' ? 'bg-blue-50/70' : 'bg-slate-50/40'}>
                <td className="py-2.5 px-4 font-bold text-slate-900">
                  Free Cash Flow to Firm (FCFF)
                </td>
                {dcfModel.cashFlowYears.map((cf) => (
                  <td key={cf.yearNumber} className="py-2.5 px-3 text-right num font-bold text-slate-900">
                    {formatScaled(cf.fcff, displayUnit)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 px-4 text-slate-500">
                  Faktor Diskonto WACC ({dcfModel.waccBreakdown.wacc.toFixed(2)}%)
                </td>
                {dcfModel.cashFlowYears.map((cf) => (
                  <td key={cf.yearNumber} className="py-2 px-3 text-right num text-slate-500">
                    {cf.discountFactorWACC.toFixed(4)}
                  </td>
                ))}
              </tr>
              <tr className="border-b-2 border-slate-200">
                <td className="py-2.5 px-4 font-semibold text-blue-900">Present Value of FCFF</td>
                {dcfModel.cashFlowYears.map((cf) => (
                  <td key={cf.yearNumber} className="py-2.5 px-3 text-right num font-semibold text-blue-900">
                    {formatScaled(cf.pvFCFF, displayUnit)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 px-4 text-slate-600">(+/−) Net Borrowing (Δ Utang Berbunga)</td>
                {dcfModel.cashFlowYears.map((cf) => (
                  <td key={cf.yearNumber} className="py-2 px-3 text-right num text-slate-700">
                    {cf.netBorrowing >= 0
                      ? `+${formatScaled(cf.netBorrowing, displayUnit)}`
                      : `(${formatScaled(-cf.netBorrowing, displayUnit)})`}
                  </td>
                ))}
              </tr>
              <tr className={resolvedConfig.activeMethod === 'FCFE' ? 'bg-blue-50/70' : 'bg-slate-50/40'}>
                <td className="py-2.5 px-4 font-bold text-slate-900">
                  Free Cash Flow to Equity (FCFE)
                </td>
                {dcfModel.cashFlowYears.map((cf) => (
                  <td key={cf.yearNumber} className="py-2.5 px-3 text-right num font-bold text-slate-900">
                    {formatScaled(cf.fcfe, displayUnit)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 px-4 text-slate-500">
                  Faktor Diskonto Ke ({dcfModel.waccBreakdown.costOfEquityKe.toFixed(2)}%)
                </td>
                {dcfModel.cashFlowYears.map((cf) => (
                  <td key={cf.yearNumber} className="py-2 px-3 text-right num text-slate-500">
                    {cf.discountFactorKe.toFixed(4)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-semibold text-slate-900">Present Value of FCFE</td>
                {dcfModel.cashFlowYears.map((cf) => (
                  <td key={cf.yearNumber} className="py-2.5 px-3 text-right num font-semibold text-slate-900">
                    {formatScaled(cf.pvFCFE, displayUnit)}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* 6. EV-to-Equity Bridge + Sensitivity Matrix 5x5 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: EV -> Equity Bridge */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <Calculator className="w-4 h-4 text-slate-600" />
              Jembatan Nilai DCF ({resolvedConfig.activeMethod})
            </h4>
            <button
              type="button"
              onClick={() => setShowTerminalAudit((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
            >
              <Info className="w-3.5 h-3.5" />
              {showTerminalAudit ? 'Tutup Formula TV' : 'Audit Formula TV'}
            </button>
          </div>

          {showTerminalAudit && (
            <div className="p-3 rounded-md bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
              <div className="font-semibold text-slate-900">
                Rincian Nilai Terminal ({dcfModel.terminalValueConfig.method === 'gordon' ? 'Gordon Growth' : 'Exit Multiple'})
              </div>
              {dcfModel.terminalValueConfig.method === 'gordon' ? (
                <>
                  <div>
                    FCF Tahun Terminal ({lastCF?.label}):{' '}
                    <strong className="num">{formatIdr(activeDcfSummary.terminalYearFCF)}</strong>
                  </div>
                  <div>
                    TV = FCF₅ × (1 + {dcfModel.terminalValueConfig.longTermGrowthRateG.toFixed(2)}%) / (
                    {activeDcfSummary.discountRateApplied.toFixed(2)}% −{' '}
                    {dcfModel.terminalValueConfig.longTermGrowthRateG.toFixed(2)}%) ={' '}
                    <strong className="num">{formatIdr(activeDcfSummary.terminalValueNominal)}</strong>
                  </div>
                </>
              ) : (
                <div>
                  TV = EBITDA₅ × {dcfModel.terminalValueConfig.exitMultipleEVtoEBITDA.toFixed(1)}x ={' '}
                  <strong className="num">{formatIdr(activeDcfSummary.terminalValueNominal)}</strong>
                </div>
              )}
              <div>
                PV TV = TV × {activeDcfSummary.discountFactorTerminal.toFixed(4)} ={' '}
                <strong className="num">{formatIdr(activeDcfSummary.pvTerminalValue)}</strong> (
                {activeDcfSummary.terminalValuePctOfTotal.toFixed(1)}% dari Total)
              </div>
            </div>
          )}

          <div className="divide-y divide-slate-100 text-xs">
            <div className="py-2 flex justify-between gap-2">
              <span className="text-slate-600">PV Arus Kas Eksplisit (5 Thn)</span>
              <span className="num font-medium text-slate-900 whitespace-nowrap">
                {formatRpScaled(activeDcfSummary.sumPvFCF, displayUnit)}
              </span>
            </div>
            <div className="py-2 flex justify-between gap-2">
              <span className="text-slate-600">
                PV Nilai Terminal ({activeDcfSummary.terminalValuePctOfTotal.toFixed(1)}%)
              </span>
              <span className="num font-medium text-slate-900 whitespace-nowrap">
                {formatRpScaled(activeDcfSummary.pvTerminalValue, displayUnit)}
              </span>
            </div>
            <div className="py-2.5 flex justify-between gap-2 bg-slate-50 -mx-2 px-2 rounded font-semibold">
              <span className="text-slate-800">
                {resolvedConfig.activeMethod === 'FCFF'
                  ? 'Nilai Perusahaan (Enterprise Value)'
                  : 'PV Arus Kas Ekuitas (FCFE)'}
              </span>
              <span className="num text-slate-900 whitespace-nowrap">
                {formatRpScaled(
                  resolvedConfig.activeMethod === 'FCFF'
                    ? activeDcfSummary.enterpriseValue
                    : activeDcfSummary.sumPvFCF + activeDcfSummary.pvTerminalValue,
                  displayUnit
                )}
              </span>
            </div>
            {resolvedConfig.activeMethod === 'FCFF' && (
              <>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-slate-600">(+) Kas &amp; Setara Kas (T-1)</span>
                  <span className="num text-emerald-700 whitespace-nowrap">
                    +{formatRpScaled(activeDcfSummary.cashAndEquivalents, displayUnit)}
                  </span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-slate-600">(−) Utang Berbunga (T-1)</span>
                  <span className="num text-red-700 whitespace-nowrap">
                    ({formatRpScaled(activeDcfSummary.totalInterestBearingDebt, displayUnit)})
                  </span>
                </div>
              </>
            )}
            {activeDcfSummary.nonOperatingAssets !== 0 && (
              <div className="py-2 flex justify-between gap-2">
                <span className="text-slate-600">(+/−) Aset Non-Operasional</span>
                <span className="num text-slate-800 whitespace-nowrap">
                  {formatRpScaled(activeDcfSummary.nonOperatingAssets, displayUnit)}
                </span>
              </div>
            )}
            <div className="pt-3 flex justify-between gap-2 items-baseline">
              <span className="font-bold text-slate-900">Indikasi Nilai Ekuitas DCF (100%)</span>
              <span className="text-base font-bold text-blue-700 num whitespace-nowrap">
                {formatIdr(activeDcfSummary.indicativeEquityValue)}
              </span>
            </div>
            <div className="py-2 flex justify-between gap-2 text-slate-600">
              <span>Nilai DCF / Lembar (Pra-Diskon · {formatNumber(activeDcfSummary.totalShares)} lbr)</span>
              <span className="num font-semibold text-slate-900 whitespace-nowrap">
                {formatIdr(activeDcfSummary.valuePerShare)}
              </span>
            </div>
            <div className="py-2 flex justify-between gap-2 text-slate-600">
              <span>PBV / P/E Implied (Pra-Diskon)</span>
              <span className="num text-slate-800 whitespace-nowrap">
                PBV {activeDcfSummary.priceToBookValuePBV.toFixed(2)}x · P/E{' '}
                {activeDcfSummary.priceToEarningsPE.toFixed(2)}x
              </span>
            </div>
          </div>

          {activeDcfSummary.terminalValuePctOfTotal > 85 && (
            <div className="p-2.5 rounded bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                PV Nilai Terminal mendominasi {activeDcfSummary.terminalValuePctOfTotal.toFixed(1)}%
                dari total nilai DCF. Pastikan asumsi Terminal Growth (g) konservatif dan teruji pada matriks sensitivitas.
              </span>
            </div>
          )}
        </div>

        {/* Right: 5x5 Sensitivity Matrix */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold text-slate-900">
                Matriks Sensitivitas 5×5 (Indikasi Ekuitas DCF {resolvedConfig.activeMethod} Pra-Diskon)
              </h4>
              <p className="text-xs text-slate-500">
                Baris: {resolvedConfig.activeMethod === 'FCFF' ? 'WACC' : 'Cost of Equity (Ke)'} (±0,75% / ±1,50%) · Kolom: Terminal Growth g (±0,50% / ±1,00%) · {unitHeaderNote}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-y border-slate-200">
                  <th className="py-2 px-2.5 text-left font-semibold text-slate-600">
                    {resolvedConfig.activeMethod === 'FCFF' ? 'WACC' : 'Ke'} \ g
                  </th>
                  {activeSensitivity.growthRates.map((g, idx) => (
                    <th
                      key={`${g}-${idx}`}
                      className={`py-2 px-2.5 text-right font-semibold num whitespace-nowrap ${
                        idx === 2 ? 'text-blue-700 bg-blue-50/60' : 'text-slate-600'
                      }`}
                    >
                      {g.toFixed(2)}%
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeSensitivity.discountRates.map((r, rIdx) => (
                  <tr key={`${r}-${rIdx}`}>
                    <td
                      className={`py-2 px-2.5 font-semibold num whitespace-nowrap ${
                        rIdx === 2 ? 'text-blue-700 bg-blue-50/60' : 'text-slate-700 bg-slate-50/40'
                      }`}
                    >
                      {r.toFixed(2)}%
                    </td>
                    {activeSensitivity.cells[rIdx]?.map((cell, gIdx) => (
                      <td
                        key={`${rIdx}-${gIdx}`}
                        className={`py-2 px-2.5 text-right num whitespace-nowrap ${
                          cell.isBaseCase
                            ? 'bg-blue-700 text-white font-bold'
                            : 'text-slate-800 hover:bg-slate-50'
                        }`}
                        title={`Nilai/lembar pra-diskon: ${formatIdr(cell.valuePerShare)}`}
                      >
                        <div>{formatScaled(cell.indicativeEquityValue, displayUnit)}</div>
                        <div
                          className={`text-[10px] ${
                            cell.isBaseCase ? 'text-blue-100' : 'text-slate-500'
                          }`}
                        >
                          {formatIdr(cell.valuePerShare)}/lbr
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 7. Collapsible Tax Audit Trail (4A) */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAuditTrail((v) => !v)}
          className="w-full px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-left"
        >
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-slate-600" />
            <span className="text-sm font-semibold text-slate-900">
              Tax Audit Trail &amp; Checklist Kewajaran Parameter DCF (PMK 79/2023, PMK 172/2023 &amp; SPI 330)
            </span>
          </div>
          {showAuditTrail ? (
            <ChevronUp className="w-4 h-4 text-slate-500" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500" />
          )}
        </button>

        {showAuditTrail && (
          <div className="p-5 space-y-4 text-xs text-slate-700">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="py-2 px-3 text-left font-semibold">Parameter</th>
                    <th className="py-2 px-3 text-left font-semibold">Nilai Terpilih</th>
                    <th className="py-2 px-3 text-left font-semibold">Rentang Wajar / Sumber</th>
                    <th className="py-2 px-3 text-left font-semibold">Regulasi</th>
                    <th className="py-2 px-3 text-center font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dcfModel.taxAuditTrail.armLengthChecklist.map((row) => (
                    <tr key={row.parameter}>
                      <td className="py-2 px-3 font-medium text-slate-900">{row.parameter}</td>
                      <td className="py-2 px-3 num font-semibold text-slate-800">{row.nilaiTerpilih}</td>
                      <td className="py-2 px-3 text-slate-600">{row.rentangWajarBenchmark}</td>
                      <td className="py-2 px-3 text-slate-600">{row.regulasi}</td>
                      <td className="py-2 px-3 text-center">
                        {row.status === 'compliant' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Wajar
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                            <AlertTriangle className="w-3.5 h-3.5" /> Telaah
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              <div className="p-3.5 rounded-md bg-slate-50 border border-slate-200 space-y-1">
                <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-700" />
                  Justifikasi Tingkat Diskonto (WACC/CAPM)
                </div>
                <p className="leading-relaxed">{dcfModel.taxAuditTrail.justifikasiDiscountRate}</p>
              </div>
              <div className="p-3.5 rounded-md bg-slate-50 border border-slate-200 space-y-1">
                <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-700" />
                  Justifikasi Pertumbuhan Terminal (g)
                </div>
                <p className="leading-relaxed">{dcfModel.taxAuditTrail.justifikasiTerminalGrowth}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Sequential Footer CTA -> Bagian 4B */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg px-5 py-3.5">
        <div className="text-xs text-slate-600">
          Indikasi Nilai Dasar 100% Ekuitas ({bundle.baseApproachLabel}):{' '}
          <strong className="text-slate-900 num">{formatIdr(bundle.baseIndicatedEquity100Pct)}</strong>
        </div>
        <button
          type="button"
          onClick={onProceedTo4B}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-blue-700 hover:bg-blue-800 text-white transition-colors"
        >
          Lanjut ke Bagian 4B: Penyesuaian DLOC &amp; DLOM
        </button>
      </div>
    </div>
  );
};
