import React, { useMemo, useState } from 'react';
import {
  Sliders,
  Copy,
  Check,
  FileSpreadsheet,
  BookOpen,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Calculator,
  Layers,
  PieChart,
  Landmark,
  AlertTriangle,
} from 'lucide-react';
import { ComputedNeracaYear } from '../../types/financial';
import { ValuationProject } from '../../types/valuation';
import { RevenueProjectionResult } from '../../types/projection';
import {
  ProformaCostDriversConfig,
  ProFormaIncomeStatementResult,
} from '../../types/proformaIncome';
import { MacroBenchmarkComparison } from '../../tools/macroKluRegistry';
import { Stage2CostOfCapitalResult } from '../../tools/costOfCapitalEngine';
import {
  calculateHistoricalCostBaselines,
  calculateProFormaIncomeStatement,
  generateProformaAuditTrailText,
  generateProformaMarkdownTable,
  generateProformaTSV,
  getDefaultCostDriversConfig,
} from '../../tools/proformaIncomeCalculations';
import { formatIdr, formatPct } from '../../utils/formatters';
import { FormattedNumberInput } from '../common/FormattedNumberInput';

interface ProFormaIncomeSectionProps {
  project: ValuationProject;
  computedNeracaYears: ComputedNeracaYear[];
  macroBenchmark: MacroBenchmarkComparison;
  costOfCapital: Stage2CostOfCapitalResult;
  revenueProjection: RevenueProjectionResult;
  proFormaIncome: ProFormaIncomeStatementResult;
  onChangeProject: (updater: (prev: ValuationProject) => ValuationProject) => void;
}

interface SyncedSliderControlProps {
  label: string;
  value: number;
  onChange: (val: number) => void;
  min: number;
  max: number;
  step?: number;
  inputMin?: number;
  inputMax?: number;
  inputStep?: number;
  unit?: string;
  disabled?: boolean;
  helperLeft?: React.ReactNode;
  helperRight?: React.ReactNode;
  note?: string;
}

const SyncedSliderControl: React.FC<SyncedSliderControlProps> = ({
  label,
  value,
  onChange,
  min,
  max,
  step = 0.5,
  inputMin,
  inputMax,
  inputStep,
  unit = '%',
  disabled = false,
  helperLeft,
  helperRight,
  note,
}) => {
  const safeValue = Number.isFinite(value) ? value : 0;
  const clampedSliderVal = Math.min(max, Math.max(min, safeValue));
  const resolvedInputStep = inputStep ?? step;

  return (
    <div className={`space-y-1.5 ${disabled ? 'opacity-60' : ''}`}>
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs text-slate-700 font-medium leading-tight">{label}</label>
        <div className="flex items-center gap-1 shrink-0">
          <input
            type="number"
            step={resolvedInputStep}
            min={inputMin}
            max={inputMax}
            disabled={disabled}
            value={safeValue}
            onChange={(e) => {
              const parsed = parseFloat(e.target.value);
              onChange(Number.isFinite(parsed) ? parsed : 0);
            }}
            className="w-20 h-7 px-2 text-xs num font-semibold text-right border border-slate-300 rounded bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100"
          />
          {unit && <span className="text-[11px] text-slate-500 min-w-[20px]">{unit}</span>}
        </div>
      </div>

      <input
        type="range"
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        value={clampedSliderVal}
        onChange={(e) => {
          const parsed = parseFloat(e.target.value);
          onChange(Number.isFinite(parsed) ? parsed : 0);
        }}
        className="w-full h-1.5 accent-blue-700 cursor-pointer disabled:cursor-not-allowed"
      />

      {(helperLeft || helperRight) && (
        <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500">
          <span className="truncate">{helperLeft}</span>
          <span className="shrink-0 num">{helperRight}</span>
        </div>
      )}
      {note && <p className="text-[10px] text-slate-500 leading-snug">{note}</p>}
    </div>
  );
};

export const ProFormaIncomeSection: React.FC<ProFormaIncomeSectionProps> = ({
  project,
  computedNeracaYears,
  macroBenchmark,
  costOfCapital,
  revenueProjection,
  proFormaIncome,
  onChangeProject,
}) => {
  const drivers = proFormaIncome.driversConfig;
  const historicalBaseline = proFormaIncome.historicalBaseline;
  const baseActual = historicalBaseline.baseYearActuals;
  const isPassiveEntity = Boolean(
    historicalBaseline.isPassiveEntity || revenueProjection.baseRevenue <= 0
  );
  const activeScenario = drivers.activeScenario ?? 'Base Case';

  const [isDriversExpanded, setIsDriversExpanded] = useState(true);
  const [isAuditTrailExpanded, setIsAuditTrailExpanded] = useState(false);
  const [copiedType, setCopiedType] = useState<'md' | 'tsv' | 'audit' | null>(null);

  const stage2Reference = useMemo(
    () => ({
      inflationPct: macroBenchmark.valuationMacro.inflationPct,
      loanInterestRatePct: costOfCapital.costOfDebtPreTaxPct,
      corporateTaxRatePct: costOfCapital.corporateTaxRatePct,
    }),
    [
      macroBenchmark.valuationMacro.inflationPct,
      costOfCapital.costOfDebtPreTaxPct,
      costOfCapital.corporateTaxRatePct,
    ]
  );

  const defaultDrivers = useMemo(() => {
    const hist = calculateHistoricalCostBaselines(
      computedNeracaYears,
      project.stage1.historicalYears,
      macroBenchmark.macroReferenceYear
    );
    return getDefaultCostDriversConfig(hist, stage2Reference);
  }, [
    computedNeracaYears,
    project.stage1.historicalYears,
    macroBenchmark.macroReferenceYear,
    stage2Reference,
  ]);

  const currentScenarioData = useMemo(() => {
    if (activeScenario === 'Optimistis') return proFormaIncome.optimistic;
    if (activeScenario === 'Pesimistis') return proFormaIncome.pessimistic;
    return proFormaIncome.baseCase;
  }, [proFormaIncome, activeScenario]);

  // Atomic commit: updates proformaIncomeDrivers + proformaIncomeResult + synced stage3.assumptions
  const commitDrivers = (nextPartial: Partial<ProformaCostDriversConfig>) => {
    const nextDrivers: ProformaCostDriversConfig = {
      ...drivers,
      ...nextPartial,
    };
    const nextResult = calculateProFormaIncomeStatement({
      projectionRows: revenueProjection.projectionRows,
      baseYear: revenueProjection.baseYear,
      baseRevenue: revenueProjection.baseRevenue,
      historicalYearsData: computedNeracaYears,
      fallbackHistoricalYears: project.stage1.historicalYears,
      referenceYear: macroBenchmark.macroReferenceYear,
      stage2Reference,
      customDrivers: nextDrivers,
      companyName: project.metadata.companyName,
    });

    onChangeProject((prev) => ({
      ...prev,
      stage3: {
        ...prev.stage3,
        proformaIncomeDrivers: nextDrivers,
        proformaIncomeResult: nextResult,
        assumptions: {
          ...prev.stage3.assumptions,
          cogsPctOfRevenue: nextDrivers.cogsPercentOfSales,
          capexPctOfRevenue: nextDrivers.capexPercentOfSales,
          effectiveTaxRatePct: nextDrivers.corporateTaxRate,
        },
      },
    }));
  };

  const handleResetToHistorical = () => {
    commitDrivers(defaultDrivers);
  };

  // Non-breaking Rupiah formatter so "Rp" never breaks onto a separate line from its digits
  const formatIdrNbsp = (val: number) => formatIdr(val).replace(/^(-?)Rp /, '$1Rp\u00A0');

  // Signed accounting formatter: positive standard, negative in parentheses (Rp ...)
  const fmtSigned = (val: number) => {
    const rounded = Math.round(val);
    if (rounded === 0) return formatIdrNbsp(0);
    if (rounded < 0) return `(${formatIdrNbsp(Math.abs(rounded))})`;
    return formatIdrNbsp(rounded);
  };

  // Expense formatter: always shown in accounting parentheses (Rp ...) when non-zero
  const fmtExpense = (val: number) => {
    const abs = Math.abs(Math.round(val));
    if (abs === 0) return formatIdrNbsp(0);
    return `(${formatIdrNbsp(abs)})`;
  };

  const handleCopy = (type: 'md' | 'tsv' | 'audit') => {
    const text =
      type === 'md'
        ? generateProformaMarkdownTable(proFormaIncome, activeScenario)
        : type === 'tsv'
          ? generateProformaTSV(proFormaIncome, activeScenario)
          : generateProformaAuditTrailText(proFormaIncome, project.metadata.companyName);
    navigator.clipboard.writeText(text);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2200);
  };

  if (project.stage1.historicalYears.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-6 text-sm text-slate-600">
        Data historis Lampiran 8A dari Tahap 1 belum tersedia. Selesaikan input Lampiran 8A terlebih dahulu agar Pro-Forma Laba Rugi dapat dibangun.
      </div>
    );
  }

  const firstYear = currentScenarioData.years[0];
  const lastYear = currentScenarioData.years[currentScenarioData.years.length - 1];
  const histPos10Nominal =
    historicalBaseline.latestOtherIncomeNominal ||
    historicalBaseline.avgPassiveFinancialIncomeNominal ||
    0;
  const currentPos10Basis = drivers.passiveFinancialIncomeNominal ?? 0;

  return (
    <div className="space-y-5">
      {/* Header & Copy Actions + 4 KPI Cards */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <div className="text-xs font-medium text-blue-700 uppercase tracking-wide">
              Modul Proyeksi Laba Rugi (Pro-Forma Income Statement) &middot; SPI 330 &amp; UU HPP
            </div>
            <h2 className="text-base font-semibold text-slate-900 mt-0.5">
              Laporan Laba Rugi Pro-Forma 5 Tahun (Basis T-1: <span className="num">{proFormaIncome.baseYear}</span>{' '}
              &rarr; <span className="num">{firstYear?.yearNumber}</span> s.d.{' '}
              <span className="num">{lastYear?.yearNumber}</span>)
            </h2>
            <p className="text-xs text-slate-600 mt-1 max-w-2xl">
              Pendapatan terhubung langsung dari modul Proyeksi Pendapatan. Alur perhitungan:
              Penjualan Bersih &rarr; Laba Kotor &rarr; (&minus;) OPEX &rarr; EBIT/EBITDA &rarr; (+/&minus;) Pendapatan/(Beban) Lain-lain Neto (Pos 10 SPT 8A) &minus; Beban Bunga &rarr; EBT &rarr; Koreksi Fiskal &amp; (&minus;) PPh Badan (<span className="num">{drivers.corporateTaxRate}%</span>) &rarr; Laba Bersih (EAT).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleCopy('md')}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center gap-1.5"
            >
              {copiedType === 'md' ? (
                <Check className="w-3.5 h-3.5 text-emerald-700" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedType === 'md' ? 'Markdown Tersalin' : 'Salin Markdown'}
            </button>
            <button
              type="button"
              onClick={() => handleCopy('tsv')}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center gap-1.5"
            >
              {copiedType === 'tsv' ? (
                <Check className="w-3.5 h-3.5 text-emerald-700" />
              ) : (
                <FileSpreadsheet className="w-3.5 h-3.5" />
              )}
              {copiedType === 'tsv' ? 'Excel TSV Tersalin' : 'Salin Excel (TSV)'}
            </button>
            <button
              type="button"
              onClick={() => handleCopy('audit')}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center gap-1.5"
            >
              {copiedType === 'audit' ? (
                <Check className="w-3.5 h-3.5 text-emerald-700" />
              ) : (
                <BookOpen className="w-3.5 h-3.5" />
              )}
              {copiedType === 'audit' ? 'Audit Trail Tersalin' : 'Salin Audit Trail'}
            </button>
          </div>
        </div>

        {/* 4 KPI Summary Cards — responsive grid & non-wrapping tabular figures */}
        <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-4 gap-3 pt-4">
          <div className="border border-slate-200 rounded-md p-3.5 bg-slate-50/50 min-w-0 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
              <span className="truncate">Laba Usaha / EBIT ({firstYear?.label})</span>
              <span className="text-[11px] font-medium text-blue-700 whitespace-nowrap shrink-0">
                {activeScenario}
              </span>
            </div>
            <div className="text-[15px] leading-snug font-bold text-slate-900 num tracking-tight whitespace-nowrap">
              {fmtSigned(firstYear?.operatingIncomeEBIT ?? 0)}
            </div>
            <div className="text-[11px] text-slate-500 flex items-baseline justify-between gap-2 pt-1 border-t border-slate-200/70">
              <span className="whitespace-nowrap">Avg EBIT Margin</span>
              <span className="num font-semibold text-slate-800 whitespace-nowrap">
                {formatPct(currentScenarioData.avgEbitMargin)}
              </span>
            </div>
          </div>

          <div className="border border-slate-200 rounded-md p-3.5 bg-slate-50/50 min-w-0 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
              <span className="truncate">EBITDA ({firstYear?.label})</span>
              <span className="text-[11px] font-medium text-slate-600 num whitespace-nowrap shrink-0">
                GPM {currentScenarioData.avgGrossMargin.toFixed(1)}%
              </span>
            </div>
            <div className="text-[15px] leading-snug font-bold text-blue-800 num tracking-tight whitespace-nowrap">
              {fmtSigned(firstYear?.ebitda ?? 0)}
            </div>
            <div className="text-[11px] text-slate-500 flex items-baseline justify-between gap-2 pt-1 border-t border-slate-200/70">
              <span className="whitespace-nowrap">Avg EBITDA Margin</span>
              <span className="num font-semibold text-blue-800 whitespace-nowrap">
                {formatPct(currentScenarioData.avgEbitdaMargin)}
              </span>
            </div>
          </div>

          <div className="border border-slate-200 rounded-md p-3.5 bg-slate-50/50 min-w-0 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
              <span className="truncate">Beban PPh Badan ({firstYear?.label})</span>
              <span className="text-[11px] font-medium text-rose-700 num whitespace-nowrap shrink-0">
                {drivers.corporateTaxRate}%{drivers.usePasal31E ? ' · 31E' : ''}
              </span>
            </div>
            <div className="text-[15px] leading-snug font-bold text-rose-700 num tracking-tight whitespace-nowrap">
              {fmtExpense(firstYear?.corporateTaxExpense ?? 0)}
            </div>
            <div className="text-[11px] text-slate-500 flex items-baseline justify-between gap-2 pt-1 border-t border-slate-200/70">
              <span className="whitespace-nowrap">Total 5-Thn</span>
              <span className="num font-semibold text-rose-800 whitespace-nowrap">
                {fmtExpense(currentScenarioData.total5YearTax)}
              </span>
            </div>
          </div>

          <div className="border border-slate-200 rounded-md p-3.5 bg-emerald-50/60 min-w-0 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2 text-xs text-emerald-800">
              <span className="truncate">Laba Bersih / EAT ({firstYear?.label})</span>
              <span className="text-[11px] font-semibold num whitespace-nowrap shrink-0">
                Avg {currentScenarioData.avgNetMargin.toFixed(1)}%
              </span>
            </div>
            <div className="text-[15px] leading-snug font-bold text-emerald-900 num tracking-tight whitespace-nowrap">
              {fmtSigned(firstYear?.netIncome ?? 0)}
            </div>
            <div className="text-[11px] text-emerald-800 flex items-baseline justify-between gap-2 pt-1 border-t border-emerald-200/80">
              <span className="whitespace-nowrap">Total 5-Thn</span>
              <span className="num font-semibold whitespace-nowrap">
                {fmtSigned(currentScenarioData.total5YearNetIncome)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Sync Pos 10 SPT Form 8A (Pendapatan / Beban Lain-lain & Non-Operasional) */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <Landmark className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <div className="font-semibold text-slate-900 flex flex-wrap items-center gap-2">
                <span>
                  Sinkronisasi Pos 10 SPT Form 8A &mdash; (+/&minus;) Pendapatan / (Beban) Lain-lain Neto &amp; Beban Tetap
                </span>
                {isPassiveEntity && (
                  <span className="text-[11px] font-semibold text-amber-800 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded">
                    Entitas Holding / Pasif (Penjualan = Rp&nbsp;0)
                  </span>
                )}
              </div>
              <p className="text-slate-600 leading-relaxed">
                Historis Basis T-1 (<span className="num font-medium">{proFormaIncome.baseYear}</span>): Pos 10 SPT 8A ={' '}
                <span
                  className={`num font-semibold whitespace-nowrap ${
                    histPos10Nominal < 0
                      ? 'text-rose-700'
                      : histPos10Nominal > 0
                        ? 'text-emerald-800'
                        : 'text-slate-900'
                  }`}
                >
                  {fmtSigned(histPos10Nominal)}
                </span>{' '}
                <span className="text-[11px] text-slate-500">
                  (
                  {histPos10Nominal < 0
                    ? 'Beban Lain-lain Neto · mengurangi EBT'
                    : histPos10Nominal > 0
                      ? 'Pendapatan Lain-lain Neto · menambah EBT'
                      : 'Netral'}
                  )
                </span>
                .
              </p>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Rumus:{' '}
                <span className="font-mono text-slate-800">
                  EBT = EBIT + Pos&nbsp;10 Lain-lain Neto &minus; Beban Bunga
                </span>
                . Konvensi tanda: angka <strong>positif (+)</strong> = Pendapatan Lain-lain (menambah EBT); angka{' '}
                <strong>negatif (&minus;)</strong> ditampilkan dalam kurung <span className="num font-medium text-rose-700">(Rp&nbsp;…)</span> = Beban Lain-lain (mengurangi EBT).
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 pt-2 border-t border-slate-200">
          <div className="bg-white border border-slate-200 rounded-md p-3 space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <label className="block text-[11px] font-medium text-slate-700">
                Basis Pos 10 Lain-lain Neto (Rp)
              </label>
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded whitespace-nowrap ${
                  currentPos10Basis < 0
                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                    : currentPos10Basis > 0
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-slate-100 text-slate-600 border border-slate-200'
                }`}
              >
                {currentPos10Basis < 0
                  ? 'Beban (−)'
                  : currentPos10Basis > 0
                    ? 'Pendapatan (+)'
                    : 'Netral (0)'}
              </span>
            </div>
            <FormattedNumberInput
              value={currentPos10Basis}
              allowNegative
              onChange={(val) => commitDrivers({ passiveFinancialIncomeNominal: val })}
              className="w-full h-8 px-2.5 text-xs font-semibold text-right"
            />
            <div className="text-[10px] text-slate-500 space-y-0.5">
              <div className="num">
                Tampil di tabel:{' '}
                <strong className={currentPos10Basis < 0 ? 'text-rose-700' : 'text-slate-800'}>
                  {fmtSigned(currentPos10Basis)}
                </strong>
              </div>
              <div className="num text-slate-400">
                SPT 8A T-1: {fmtSigned(defaultDrivers.passiveFinancialIncomeNominal ?? 0)} (gunakan tanda &minus; untuk beban)
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-md p-3 flex flex-col justify-between">
            <SyncedSliderControl
              label="Pertumbuhan Pos 10 Lain-lain"
              value={drivers.passiveIncomeGrowthPct ?? 3.5}
              onChange={(val) => commitDrivers({ passiveIncomeGrowthPct: val })}
              min={-15}
              max={20}
              step={0.25}
              inputMin={-50}
              inputMax={100}
              inputStep={0.25}
              unit="%"
              helperLeft={`Majemuk ${firstYear?.yearNumber ?? ''}–${lastYear?.yearNumber ?? ''}`}
              helperRight="±1% per skenario"
              note="Tanda positif/negatif mengikuti basis Pos 10."
            />
          </div>

          <div className="bg-white border border-slate-200 rounded-md p-3 space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <label className="block text-[11px] font-medium text-slate-700">
                Beban Bunga Pinjaman / Thn (Rp)
              </label>
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 whitespace-nowrap">
                Pengurang (&minus;)
              </span>
            </div>
            <FormattedNumberInput
              value={drivers.annualInterestExpenseNominal ?? 0}
              min={0}
              onChange={(val) =>
                commitDrivers({ annualInterestExpenseNominal: Math.max(0, val) })
              }
              className="w-full h-8 px-2.5 text-xs font-semibold text-right"
            />
            <div className="text-[10px] text-slate-500 space-y-0.5">
              <div className="num">
                Tampil di tabel: <strong className="text-slate-800">{fmtExpense(drivers.annualInterestExpenseNominal ?? 0)}</strong>
              </div>
              <div className="text-slate-400">
                Kd Tahap 2: <span className="num">{costOfCapital.costOfDebtPreTaxPct.toFixed(2)}%</span>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-md p-3 space-y-1.5">
            <label className="block text-[11px] font-medium text-slate-700">
              Basis G&amp;A Tetap Tahunan (Rp)
            </label>
            <FormattedNumberInput
              value={drivers.fixedAdminBaseNominal}
              min={0}
              onChange={(val) => commitDrivers({ fixedAdminBaseNominal: Math.max(0, val) })}
              className="w-full h-8 px-2.5 text-xs font-semibold text-right"
            />
            <div className="text-[10px] text-slate-500 space-y-0.5">
              <div className="num">
                Nominal: <strong className="text-slate-800">{formatIdrNbsp(drivers.fixedAdminBaseNominal)}</strong>
              </div>
              <div className="num text-slate-400">
                SPT 8A: {formatIdrNbsp(defaultDrivers.fixedAdminBaseNominal)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Panel 1: Kalibrasi Cost Drivers, OPEX, Penyusutan & Pajak (Uniform Two-Way Sliders + Numeric Inputs) */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setIsDriversExpanded((v) => !v)}
            className="flex items-center gap-2.5 text-left"
          >
            <Sliders className="w-4 h-4 text-blue-700" />
            <div>
              <div className="text-sm font-semibold text-slate-900">
                1. Parameter Penggerak Laba Rugi (HPP, OPEX, Penyusutan &amp; PPh Badan)
              </div>
              <div className="text-xs text-slate-500">
                Kontrol sinkron dua arah (slider &amp; input angka); setiap perubahan otomatis tersimpan ke state Tahap 3
              </div>
            </div>
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleResetToHistorical}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reset ke Historis SPT 8A
            </button>
            <button
              type="button"
              onClick={() => setIsDriversExpanded((v) => !v)}
              className="text-xs font-medium text-blue-700 inline-flex items-center gap-1"
            >
              <span>{isDriversExpanded ? 'Sembunyikan' : 'Tampilkan'}</span>
              {isDriversExpanded ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {isDriversExpanded && (
          <div className="p-5 grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Group A: HPP / COGS */}
            <div className="p-4 rounded-md bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                  <PieChart className="w-3.5 h-3.5 text-blue-700" />
                  A. Harga Pokok Penjualan (HPP)
                </span>
                <span className="text-[11px] text-slate-500 num">
                  Hist: {historicalBaseline.avgCogsPercent.toFixed(1)}%
                </span>
              </div>

              <SyncedSliderControl
                label="Rasio HPP (% Penjualan)"
                value={drivers.cogsPercentOfSales}
                onChange={(val) =>
                  commitDrivers({ cogsPercentOfSales: Math.max(0, Math.min(100, val)) })
                }
                min={0}
                max={95}
                step={0.5}
                inputMin={0}
                inputMax={100}
                inputStep={0.1}
                unit="%"
                disabled={isPassiveEntity}
                helperLeft={
                  <>
                    GPM Awal:{' '}
                    <strong className="text-slate-800 num">
                      {(100 - drivers.cogsPercentOfSales).toFixed(1)}%
                    </strong>
                  </>
                }
                helperRight={`KLU: ${macroBenchmark.klu.typicalGrossMarginRange[0]}%–${macroBenchmark.klu.typicalGrossMarginRange[1]}%`}
              />

              <div className="pt-3 border-t border-slate-200">
                <SyncedSliderControl
                  label="Tren Efisiensi HPP (bps/thn)"
                  value={drivers.cogsEfficiencyTrendBps}
                  onChange={(val) => commitDrivers({ cogsEfficiencyTrendBps: val })}
                  min={-200}
                  max={200}
                  step={10}
                  inputMin={-500}
                  inputMax={500}
                  inputStep={10}
                  unit="bps"
                  disabled={isPassiveEntity}
                  helperLeft="−200 bps (naik)"
                  helperRight="+200 bps (efisien)"
                  note="Positif (+bps) menurunkan rasio HPP setiap tahun; negatif (−bps) menaikkan rasio HPP."
                />
              </div>

              <div className="pt-3 border-t border-slate-200 text-[11px] text-slate-600 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span>Rata-rata GPM Proyeksi (Base Case)</span>
                  <span className="num font-semibold text-slate-900">
                    {proFormaIncome.baseCase.avgGrossMargin.toFixed(2)}%
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>GPM Historis SPT 8A (Basis T-1)</span>
                  <span className="num font-medium text-slate-700">
                    {historicalBaseline.avgGrossMargin.toFixed(2)}%
                  </span>
                </div>
              </div>
            </div>

            {/* Group B: OPEX & Penyusutan */}
            <div className="p-4 rounded-md bg-slate-50 border border-slate-200 space-y-3.5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-blue-700" />
                  B. OPEX &amp; Penyusutan
                </span>
                <span className="text-[11px] text-slate-500 num">
                  Hist: {historicalBaseline.avgOpexPercent.toFixed(1)}%
                </span>
              </div>

              <SyncedSliderControl
                label="Penjualan Var. (% Sales)"
                value={drivers.variableSellingPercent}
                onChange={(val) => commitDrivers({ variableSellingPercent: Math.max(0, val) })}
                min={0}
                max={30}
                step={0.1}
                inputMin={0}
                inputMax={100}
                inputStep={0.1}
                unit="%"
                disabled={isPassiveEntity}
              />

              <div className="pt-2.5 border-t border-slate-200">
                <SyncedSliderControl
                  label="G&A Variabel (% Sales)"
                  value={drivers.variableAdminPercent}
                  onChange={(val) => commitDrivers({ variableAdminPercent: Math.max(0, val) })}
                  min={0}
                  max={30}
                  step={0.1}
                  inputMin={0}
                  inputMax={100}
                  inputStep={0.1}
                  unit="%"
                  disabled={isPassiveEntity}
                />
              </div>

              <div className="pt-2.5 border-t border-slate-200">
                <SyncedSliderControl
                  label="Inflasi G&A Tetap (%/thn)"
                  value={drivers.fixedAdminInflationIndex}
                  onChange={(val) => commitDrivers({ fixedAdminInflationIndex: val })}
                  min={0}
                  max={15}
                  step={0.1}
                  inputMin={-10}
                  inputMax={50}
                  inputStep={0.1}
                  unit="%"
                />
              </div>

              <div className="pt-2.5 border-t border-slate-200">
                <SyncedSliderControl
                  label="CapEx (% Sales)"
                  value={drivers.capexPercentOfSales}
                  onChange={(val) => commitDrivers({ capexPercentOfSales: Math.max(0, val) })}
                  min={0}
                  max={25}
                  step={0.25}
                  inputMin={0}
                  inputMax={100}
                  inputStep={0.25}
                  unit="%"
                  disabled={isPassiveEntity}
                />
              </div>

              <div className="pt-2.5 border-t border-slate-200">
                <SyncedSliderControl
                  label="Depr. CapEx Baru (%/thn)"
                  value={drivers.depreciationOnNewCapexPercent}
                  onChange={(val) =>
                    commitDrivers({ depreciationOnNewCapexPercent: Math.max(0, val) })
                  }
                  min={0}
                  max={35}
                  step={0.5}
                  inputMin={0}
                  inputMax={100}
                  inputStep={0.5}
                  unit="%"
                />
              </div>

              <div className="pt-2.5 border-t border-slate-200 space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <label className="text-slate-700 font-medium">Penyusutan Eksisting (Rp/thn)</label>
                  <span className="text-[10px] text-slate-500 num">
                    {formatIdrNbsp(drivers.annualDepreciationNominal)}
                  </span>
                </div>
                <FormattedNumberInput
                  value={drivers.annualDepreciationNominal}
                  min={0}
                  onChange={(val) =>
                    commitDrivers({ annualDepreciationNominal: Math.max(0, val) })
                  }
                  className="w-full h-8 px-2.5 text-xs text-right"
                />
              </div>
            </div>

            {/* Group C: Fiskal & PPh Badan */}
            <div className="p-4 rounded-md bg-slate-50 border border-slate-200 space-y-3.5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                  <Calculator className="w-3.5 h-3.5 text-blue-700" />
                  C. Rekonsiliasi Fiskal &amp; PPh Badan
                </span>
                <span className="text-[11px] font-semibold text-emerald-700 num">UU HPP</span>
              </div>

              <SyncedSliderControl
                label="Tarif PPh Badan (%)"
                value={drivers.corporateTaxRate}
                onChange={(val) =>
                  commitDrivers({ corporateTaxRate: Math.max(0, Math.min(40, val)) })
                }
                min={0}
                max={35}
                step={0.5}
                inputMin={0}
                inputMax={40}
                inputStep={0.5}
                unit="%"
                helperLeft="Tarif standar UU HPP: 22%"
                helperRight={`Tahap 2: ${costOfCapital.corporateTaxRatePct}%`}
              />

              <div className="pt-2.5 border-t border-slate-200">
                <SyncedSliderControl
                  label="Koreksi Fiskal Positif (% OPEX)"
                  value={drivers.fiscalCorrectionPercentOfOpex}
                  onChange={(val) =>
                    commitDrivers({ fiscalCorrectionPercentOfOpex: Math.max(0, val) })
                  }
                  min={0}
                  max={25}
                  step={0.5}
                  inputMin={0}
                  inputMax={100}
                  inputStep={0.5}
                  unit="%"
                  note="Menambah Penghasilan Kena Pajak (PhKP = EBT + Koreksi Fiskal)."
                />
              </div>

              <div className="pt-2.5 border-t border-slate-200">
                <SyncedSliderControl
                  label="Tambahan Lain-lain Var. (% Sales)"
                  value={drivers.netOtherExpensePercent}
                  onChange={(val) => commitDrivers({ netOtherExpensePercent: val })}
                  min={-10}
                  max={10}
                  step={0.1}
                  inputMin={-50}
                  inputMax={50}
                  inputStep={0.1}
                  unit="%"
                  disabled={isPassiveEntity}
                  helperLeft="− Beban Lain-lain"
                  helperRight="+ Pendapatan Lain-lain"
                  note="Positif (+) menambah Pos 10 Pendapatan Lain; negatif (−) menambah Beban Lain dalam kurung."
                />
              </div>

              <label className="flex items-start gap-2 pt-2.5 border-t border-slate-200 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={drivers.usePasal31E}
                  onChange={(e) => commitDrivers({ usePasal31E: e.target.checked })}
                  className="mt-0.5 rounded border-slate-300 accent-blue-700"
                />
                <span className="leading-snug">
                  Terapkan Fasilitas Pasal 31E (pengurangan tarif 50% atas bagian omzet s.d. Rp&nbsp;4,8M bila peredaran bruto &le; Rp&nbsp;50M)
                </span>
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Panel 2: Tabel Matriks Laporan Laba Rugi Pro-Forma (5 Tahun + Basis T-1 + Total/Avg) */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              2. Tabel Laporan Laba Rugi Pro-Forma (Basis T-1 &amp; Proyeksi 5 Tahun)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Konvensi tanda akuntansi: angka dalam tanda kurung <span className="num font-medium text-slate-700">(Rp&nbsp;…)</span> berarti beban/pengurang atau rugi; tanpa kurung berarti pendapatan/penambah atau laba.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md text-xs">
            {(['Base Case', 'Optimistis', 'Pesimistis'] as const).map((sc) => (
              <button
                key={sc}
                type="button"
                onClick={() => commitDrivers({ activeScenario: sc })}
                className={`px-3 py-1 rounded font-medium transition-colors whitespace-nowrap ${
                  activeScenario === sc
                    ? sc === 'Base Case'
                      ? 'bg-blue-700 text-white'
                      : sc === 'Optimistis'
                        ? 'bg-emerald-700 text-white'
                        : 'bg-rose-700 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {sc}
              </button>
            ))}
          </div>
        </div>

        {currentScenarioData.total5YearNetIncome < 0 && (
          <div className="px-5 py-2.5 bg-amber-50 border-b border-amber-200 text-xs text-amber-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              Total Laba Bersih 5 Tahun pada skenario <strong>{activeScenario}</strong> bernilai negatif. Tinjau kembali rasio HPP, G&amp;A tetap, atau beban bunga sebelum melanjutkan ke Neraca Pro-Forma.
            </span>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-2.5 px-4 font-semibold min-w-[260px]">
                  Pos Laporan Laba Rugi Pro-Forma (Rp)
                </th>
                <th className="py-2.5 px-3 text-right font-semibold bg-slate-100/70 num whitespace-nowrap">
                  <div>Basis ({proFormaIncome.baseYear})</div>
                  <div className="text-[10px] font-normal text-slate-500">SPT Form 8A</div>
                </th>
                {currentScenarioData.years.map((y) => (
                  <th
                    key={y.yearNumber}
                    className="py-2.5 px-3 text-right font-semibold num whitespace-nowrap"
                  >
                    {y.label}
                  </th>
                ))}
                <th className="py-2.5 px-4 text-right font-semibold bg-blue-50/70 text-blue-950 num whitespace-nowrap">
                  <div>5-Yr Total / Avg</div>
                  <div className="text-[10px] font-normal text-blue-700">Akumulasi</div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {/* 1. Penjualan Bersih */}
              <tr className="bg-blue-50/40 font-semibold text-slate-900">
                <td className="py-2.5 px-4">1. Penjualan Bersih (Net Revenue)</td>
                <td className="py-2.5 px-3 text-right num whitespace-nowrap bg-slate-50/80">
                  {baseActual ? fmtSigned(baseActual.revenue) : fmtSigned(proFormaIncome.baseRevenue)}
                </td>
                {currentScenarioData.years.map((y) => (
                  <td key={y.yearNumber} className="py-2.5 px-3 text-right num whitespace-nowrap">
                    {fmtSigned(y.revenue)}
                  </td>
                ))}
                <td className="py-2.5 px-4 text-right num whitespace-nowrap bg-blue-50/70 font-bold text-blue-950">
                  {fmtSigned(currentScenarioData.total5YearRevenue)}
                </td>
              </tr>
              <tr className="text-slate-500">
                <td className="py-1.5 px-4 pl-7 text-[11px]">Pertumbuhan Penjualan YoY (%)</td>
                <td className="py-1.5 px-3 text-right num bg-slate-50/60">&mdash;</td>
                {currentScenarioData.years.map((y) => (
                  <td key={y.yearNumber} className="py-1.5 px-3 text-right num whitespace-nowrap text-emerald-700 font-medium">
                    {y.revenueGrowthPct >= 0 ? '+' : ''}
                    {y.revenueGrowthPct.toFixed(2)}%
                  </td>
                ))}
                <td className="py-1.5 px-4 text-right num whitespace-nowrap bg-blue-50/40 font-semibold text-emerald-800">
                  CAGR {currentScenarioData.cagr5YearRevenue.toFixed(2)}%
                </td>
              </tr>
              <tr className="hover:bg-slate-50/70 text-slate-700">
                <td className="py-2 px-4 pl-7">(&minus;) Harga Pokok Penjualan (HPP / COGS)</td>
                <td className="py-2 px-3 text-right num whitespace-nowrap bg-slate-50/60">
                  {baseActual ? fmtExpense(baseActual.cogs) : '—'}
                </td>
                {currentScenarioData.years.map((y) => (
                  <td key={y.yearNumber} className="py-2 px-3 text-right num whitespace-nowrap">
                    {fmtExpense(y.cogs)}
                  </td>
                ))}
                <td className="py-2 px-4 text-right num whitespace-nowrap bg-blue-50/40">
                  {fmtExpense(currentScenarioData.total5YearCogs)}
                </td>
              </tr>

              {/* 2. Laba Kotor */}
              <tr className="bg-slate-50 font-semibold text-slate-900">
                <td className="py-2.5 px-4">2. Laba Kotor (Gross Profit)</td>
                <td className="py-2.5 px-3 text-right num whitespace-nowrap bg-slate-100/60">
                  <div>{baseActual ? fmtSigned(baseActual.grossProfit) : '—'}</div>
                  {baseActual && (
                    <div className="text-[10px] font-normal text-slate-500">
                      {baseActual.grossMarginPct.toFixed(2)}%
                    </div>
                  )}
                </td>
                {currentScenarioData.years.map((y) => (
                  <td key={y.yearNumber} className="py-2.5 px-3 text-right num whitespace-nowrap">
                    <div>{fmtSigned(y.grossProfit)}</div>
                    <div className="text-[10px] font-normal text-emerald-700">
                      {y.grossProfitMargin.toFixed(2)}%
                    </div>
                  </td>
                ))}
                <td className="py-2.5 px-4 text-right num whitespace-nowrap bg-blue-50/70 font-bold">
                  <div>{fmtSigned(currentScenarioData.total5YearGrossProfit)}</div>
                  <div className="text-[10px] font-medium text-emerald-800">
                    Avg {currentScenarioData.avgGrossMargin.toFixed(2)}%
                  </div>
                </td>
              </tr>

              {/* 3. Beban Operasional */}
              <tr className="bg-rose-50/30 font-semibold text-slate-900">
                <td className="py-2 px-4">3. (&minus;) Beban Operasional (OPEX)</td>
                <td className="py-2 px-3 text-right num whitespace-nowrap text-rose-800 bg-slate-50/60">
                  {baseActual ? fmtExpense(baseActual.totalOpex) : '—'}
                </td>
                {currentScenarioData.years.map((y) => (
                  <td key={y.yearNumber} className="py-2 px-3 text-right num whitespace-nowrap text-rose-800">
                    {fmtExpense(y.totalOpex)}
                  </td>
                ))}
                <td className="py-2 px-4 text-right num whitespace-nowrap text-rose-900 bg-blue-50/40 font-bold">
                  {fmtExpense(currentScenarioData.total5YearOpex)}
                </td>
              </tr>
              <tr className="hover:bg-slate-50/70 text-slate-600">
                <td className="py-1.5 px-4 pl-7">a. Beban Penjualan &amp; Pemasaran</td>
                <td className="py-1.5 px-3 text-right num whitespace-nowrap bg-slate-50/60">
                  {baseActual ? fmtExpense(baseActual.sellingExpense) : '—'}
                </td>
                {currentScenarioData.years.map((y) => (
                  <td key={y.yearNumber} className="py-1.5 px-3 text-right num whitespace-nowrap">
                    {fmtExpense(y.sellingExpense)}
                  </td>
                ))}
                <td className="py-1.5 px-4 text-right num whitespace-nowrap bg-blue-50/40">
                  {fmtExpense(currentScenarioData.total5YearSellingExpense)}
                </td>
              </tr>
              <tr className="hover:bg-slate-50/70 text-slate-600">
                <td className="py-1.5 px-4 pl-7">b. Beban Umum &amp; Administrasi (Tetap + Var.)</td>
                <td className="py-1.5 px-3 text-right num whitespace-nowrap bg-slate-50/60">
                  {baseActual ? fmtExpense(baseActual.adminExpense) : '—'}
                </td>
                {currentScenarioData.years.map((y) => (
                  <td key={y.yearNumber} className="py-1.5 px-3 text-right num whitespace-nowrap">
                    {fmtExpense(y.adminExpense)}
                  </td>
                ))}
                <td className="py-1.5 px-4 text-right num whitespace-nowrap bg-blue-50/40">
                  {fmtExpense(currentScenarioData.total5YearAdminExpense)}
                </td>
              </tr>
              <tr className="hover:bg-slate-50/70 text-slate-600">
                <td className="py-1.5 px-4 pl-7">c. Beban Penyusutan &amp; Amortisasi</td>
                <td className="py-1.5 px-3 text-right num whitespace-nowrap bg-slate-50/60">
                  {baseActual ? fmtExpense(baseActual.depreciationExpense) : '—'}
                </td>
                {currentScenarioData.years.map((y) => (
                  <td key={y.yearNumber} className="py-1.5 px-3 text-right num whitespace-nowrap">
                    {fmtExpense(y.depreciationExpense)}
                  </td>
                ))}
                <td className="py-1.5 px-4 text-right num whitespace-nowrap bg-blue-50/40">
                  {fmtExpense(currentScenarioData.total5YearDepreciation)}
                </td>
              </tr>

              {/* 4. EBIT & Memo EBITDA */}
              <tr className="bg-slate-50 font-semibold text-slate-900">
                <td className="py-2.5 px-4">4. Laba Usaha / Operasional (EBIT)</td>
                <td className="py-2.5 px-3 text-right num whitespace-nowrap bg-slate-100/60">
                  <div>{baseActual ? fmtSigned(baseActual.operatingIncomeEBIT) : '—'}</div>
                  {baseActual && (
                    <div className="text-[10px] font-normal text-slate-500">
                      {baseActual.ebitMarginPct.toFixed(2)}%
                    </div>
                  )}
                </td>
                {currentScenarioData.years.map((y) => (
                  <td
                    key={y.yearNumber}
                    className={`py-2.5 px-3 text-right num whitespace-nowrap ${
                      y.operatingIncomeEBIT < 0 ? 'text-rose-700' : 'text-slate-900'
                    }`}
                  >
                    <div>{fmtSigned(y.operatingIncomeEBIT)}</div>
                    <div className="text-[10px] font-normal text-blue-700">
                      {y.ebitMargin.toFixed(2)}%
                    </div>
                  </td>
                ))}
                <td className="py-2.5 px-4 text-right num whitespace-nowrap bg-blue-50/70 font-bold text-blue-950">
                  <div>{fmtSigned(currentScenarioData.total5YearEBIT)}</div>
                  <div className="text-[10px] font-medium text-blue-700">
                    Avg {currentScenarioData.avgEbitMargin.toFixed(2)}%
                  </div>
                </td>
              </tr>
              <tr className="text-slate-600">
                <td className="py-1.5 px-4 pl-7 text-[11px] font-medium">
                  Memo: EBITDA (EBIT + Penyusutan)
                </td>
                <td className="py-1.5 px-3 text-right num whitespace-nowrap bg-slate-50/60">
                  {baseActual ? fmtSigned(baseActual.ebitda) : '—'}
                </td>
                {currentScenarioData.years.map((y) => (
                  <td key={y.yearNumber} className="py-1.5 px-3 text-right num whitespace-nowrap">
                    <div>{fmtSigned(y.ebitda)}</div>
                    <div className="text-[10px] text-slate-500">{y.ebitdaMargin.toFixed(2)}%</div>
                  </td>
                ))}
                <td className="py-1.5 px-4 text-right num whitespace-nowrap bg-blue-50/40 font-semibold">
                  <div>{fmtSigned(currentScenarioData.total5YearEBITDA)}</div>
                  <div className="text-[10px] font-normal text-slate-600">
                    Avg {currentScenarioData.avgEbitdaMargin.toFixed(2)}%
                  </div>
                </td>
              </tr>

              {/* 5. (+/−) Pendapatan / (Beban) Lain-lain & Bunga */}
              <tr className="hover:bg-slate-50/70 font-medium text-slate-900">
                <td className="py-2 px-4">
                  <div>5. (+/&minus;) Pendapatan / (Beban) Lain-lain Neto (Pos 10 SPT 8A)</div>
                  <div className="text-[10px] font-normal text-slate-500">
                    Tanpa kurung = Pendapatan (+EBT) &middot; Kurung (Rp) = Beban (&minus;EBT)
                  </div>
                </td>
                <td
                  className={`py-2 px-3 text-right num whitespace-nowrap bg-slate-50/60 ${
                    (baseActual ? baseActual.otherIncome : currentPos10Basis) < 0
                      ? 'text-rose-700'
                      : (baseActual ? baseActual.otherIncome : currentPos10Basis) > 0
                        ? 'text-emerald-800'
                        : 'text-slate-700'
                  }`}
                >
                  {baseActual ? fmtSigned(baseActual.otherIncome) : fmtSigned(currentPos10Basis)}
                </td>
                {currentScenarioData.years.map((y) => (
                  <td
                    key={y.yearNumber}
                    className={`py-2 px-3 text-right num whitespace-nowrap ${
                      y.otherIncome < 0
                        ? 'text-rose-700'
                        : y.otherIncome > 0
                          ? 'text-emerald-800'
                          : 'text-slate-700'
                    }`}
                  >
                    {fmtSigned(y.otherIncome)}
                  </td>
                ))}
                <td
                  className={`py-2 px-4 text-right num whitespace-nowrap bg-blue-50/40 font-semibold ${
                    currentScenarioData.total5YearOtherIncome < 0
                      ? 'text-rose-700'
                      : currentScenarioData.total5YearOtherIncome > 0
                        ? 'text-emerald-800'
                        : 'text-slate-700'
                  }`}
                >
                  {fmtSigned(currentScenarioData.total5YearOtherIncome)}
                </td>
              </tr>
              <tr className="hover:bg-slate-50/70 text-slate-600">
                <td className="py-1.5 px-4 pl-7">(&minus;) Beban Bunga Pinjaman</td>
                <td className="py-1.5 px-3 text-right num whitespace-nowrap bg-slate-50/60">
                  {baseActual ? fmtExpense(baseActual.interestExpense) : fmtExpense(0)}
                </td>
                {currentScenarioData.years.map((y) => (
                  <td key={y.yearNumber} className="py-1.5 px-3 text-right num whitespace-nowrap">
                    {fmtExpense(y.interestExpense)}
                  </td>
                ))}
                <td className="py-1.5 px-4 text-right num whitespace-nowrap bg-blue-50/40">
                  {fmtExpense(currentScenarioData.total5YearInterestExpense)}
                </td>
              </tr>

              {/* 6. EBT & Rekonsiliasi Fiskal */}
              <tr className="bg-slate-100/80 font-semibold text-slate-900">
                <td className="py-2.5 px-4">6. Laba Sebelum Pajak (EBT)</td>
                <td className="py-2.5 px-3 text-right num whitespace-nowrap bg-slate-100">
                  {baseActual ? fmtSigned(baseActual.earningsBeforeTaxEBT) : '—'}
                </td>
                {currentScenarioData.years.map((y) => (
                  <td
                    key={y.yearNumber}
                    className={`py-2.5 px-3 text-right num whitespace-nowrap ${
                      y.earningsBeforeTaxEBT < 0 ? 'text-rose-700' : 'text-slate-900'
                    }`}
                  >
                    <div>{fmtSigned(y.earningsBeforeTaxEBT)}</div>
                    <div className="text-[10px] font-normal text-slate-500">
                      {y.ebtMargin.toFixed(2)}%
                    </div>
                  </td>
                ))}
                <td className="py-2.5 px-4 text-right num whitespace-nowrap bg-blue-50/70 font-bold">
                  {fmtSigned(currentScenarioData.total5YearEBT)}
                </td>
              </tr>
              <tr className="bg-amber-50/30 text-amber-900">
                <td className="py-1.5 px-4 pl-7 text-[11px]">
                  (+) Koreksi Fiskal Positif ({drivers.fiscalCorrectionPercentOfOpex}% OPEX)
                </td>
                <td className="py-1.5 px-3 text-right num whitespace-nowrap bg-slate-50/60">
                  {baseActual ? `+${fmtSigned(baseActual.fiscalCorrection)}` : '—'}
                </td>
                {currentScenarioData.years.map((y) => (
                  <td key={y.yearNumber} className="py-1.5 px-3 text-right num whitespace-nowrap">
                    +{fmtSigned(y.fiscalCorrection)}
                  </td>
                ))}
                <td className="py-1.5 px-4 text-right num whitespace-nowrap bg-blue-50/40">
                  +{fmtSigned(currentScenarioData.total5YearFiscalCorrection)}
                </td>
              </tr>
              <tr className="bg-amber-50/30 text-slate-800 font-medium">
                <td className="py-1.5 px-4 pl-7 text-[11px]">
                  (=) Penghasilan Kena Pajak (PhKP)
                </td>
                <td className="py-1.5 px-3 text-right num whitespace-nowrap bg-slate-50/60">
                  {baseActual ? fmtSigned(baseActual.taxableIncomePhKP) : '—'}
                </td>
                {currentScenarioData.years.map((y) => (
                  <td key={y.yearNumber} className="py-1.5 px-3 text-right num whitespace-nowrap">
                    {fmtSigned(y.taxableIncomePhKP)}
                  </td>
                ))}
                <td className="py-1.5 px-4 text-right num whitespace-nowrap bg-blue-50/40 font-semibold">
                  {fmtSigned(currentScenarioData.total5YearPhKP)}
                </td>
              </tr>

              {/* 7. Beban PPh Badan */}
              <tr className="bg-rose-50/30 font-semibold text-rose-800">
                <td className="py-2 px-4">
                  7. (&minus;) Beban Pajak Penghasilan (PPh Badan {drivers.corporateTaxRate}%)
                </td>
                <td className="py-2 px-3 text-right num whitespace-nowrap bg-slate-50/60">
                  {baseActual ? fmtExpense(baseActual.corporateTaxExpense) : '—'}
                </td>
                {currentScenarioData.years.map((y) => (
                  <td key={y.yearNumber} className="py-2 px-3 text-right num whitespace-nowrap">
                    <div>{fmtExpense(y.corporateTaxExpense)}</div>
                    <div className="text-[10px] font-normal text-rose-600">
                      ETR {y.effectiveTaxRate.toFixed(1)}%
                    </div>
                  </td>
                ))}
                <td className="py-2 px-4 text-right num whitespace-nowrap bg-blue-50/40 font-bold">
                  {fmtExpense(currentScenarioData.total5YearTax)}
                </td>
              </tr>

              {/* 8. Laba Bersih / EAT */}
              <tr className="bg-emerald-50 font-bold text-emerald-950 border-t-2 border-emerald-500">
                <td className="py-3 px-4">8. Laba Bersih (Net Income / EAT)</td>
                <td
                  className={`py-3 px-3 text-right num whitespace-nowrap bg-emerald-100/50 ${
                    baseActual && baseActual.netIncome < 0 ? 'text-rose-700' : ''
                  }`}
                >
                  <div>{baseActual ? fmtSigned(baseActual.netIncome) : '—'}</div>
                  {baseActual && (
                    <div className="text-[10px] font-medium text-emerald-800">
                      {baseActual.netMarginPct.toFixed(2)}%
                    </div>
                  )}
                </td>
                {currentScenarioData.years.map((y) => (
                  <td
                    key={y.yearNumber}
                    className={`py-3 px-3 text-right num whitespace-nowrap ${
                      y.netIncome < 0 ? 'text-rose-700' : ''
                    }`}
                  >
                    <div>{fmtSigned(y.netIncome)}</div>
                    <div className="text-[10px] font-semibold text-emerald-700">
                      {y.netProfitMargin.toFixed(2)}%
                    </div>
                  </td>
                ))}
                <td
                  className={`py-3 px-4 text-right num whitespace-nowrap bg-emerald-100/70 ${
                    currentScenarioData.total5YearNetIncome < 0 ? 'text-rose-700' : ''
                  }`}
                >
                  <div>{fmtSigned(currentScenarioData.total5YearNetIncome)}</div>
                  <div className="text-[10px] font-semibold text-emerald-800">
                    Avg {currentScenarioData.avgNetMargin.toFixed(2)}%
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Panel 3: Tax Audit Trail */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <button
          type="button"
          onClick={() => setIsAuditTrailExpanded((v) => !v)}
          className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors"
        >
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-4 h-4 text-blue-700" />
            <div>
              <div className="text-sm font-semibold text-slate-900">
                3. Catatan Kepatuhan &amp; Defensibilitas Pajak Laba Rugi (Tax Audit Trail)
              </div>
              <div className="text-xs text-slate-500">
                Justifikasi HPP, OPEX, Pendapatan Lain-lain Pos 10 SPT 8A, Koreksi Fiskal &amp; PPh Badan UU HPP
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-blue-700">
            <span>{isAuditTrailExpanded ? 'Sembunyikan' : 'Baca Kertas Kerja'}</span>
            {isAuditTrailExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </div>
        </button>

        {isAuditTrailExpanded && (
          <div className="px-5 pb-5 pt-3 border-t border-slate-200 space-y-4 text-xs text-slate-700 leading-relaxed">
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md">
              <div className="font-semibold text-slate-900 mb-1.5">Dasar Hukum &amp; Standar Regulasi</div>
              <ul className="list-disc pl-4 space-y-1">
                {proFormaIncome.taxAuditTrail.dasarHukum.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <div>
                <div className="font-semibold text-slate-900 mb-1">
                  A. Justifikasi Kewajaran HPP &amp; Marjin Laba Kotor (GPM)
                </div>
                <p>{proFormaIncome.taxAuditTrail.justifikasiHPPdanGrossMargin}</p>
              </div>
              <div>
                <div className="font-semibold text-slate-900 mb-1">
                  B. Dekomposisi Beban Operasional (OPEX) &amp; Marjin Operasional (EBIT/EBITDA)
                </div>
                <p>{proFormaIncome.taxAuditTrail.justifikasiOpexDanOperatingMargin}</p>
              </div>
              <div>
                <div className="font-semibold text-slate-900 mb-1">
                  C. Perlakuan Fiskal, Pendapatan Lain-lain, EBT &amp; PPh Badan
                </div>
                <p className="whitespace-pre-line">
                  {proFormaIncome.taxAuditTrail.perlakuanFiskalDanPajakBadan}
                </p>
              </div>
              <div>
                <div className="font-semibold text-slate-900 mb-1">
                  D. Konsistensi Kapasitas Penghasilan &amp; Indikator Laba (PLI)
                </div>
                <p>{proFormaIncome.taxAuditTrail.pengujianTNMMDanPLI}</p>
              </div>
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-md text-emerald-950">
                <div className="font-semibold mb-1">Kesimpulan Kepatuhan &amp; Defensibilitas</div>
                <p>{proFormaIncome.taxAuditTrail.kesimpulanKepatuhanTransferPricing}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
