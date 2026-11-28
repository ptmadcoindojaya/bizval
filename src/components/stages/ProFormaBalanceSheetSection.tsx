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
  Scale,
  ShieldCheck,
  AlertTriangle,
  Info,
  Layers,
  Landmark,
  Wallet,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { ComputedNeracaYear } from '../../types/financial';
import { ValuationProject } from '../../types/valuation';
import { ProFormaIncomeStatementResult } from '../../types/proformaIncome';
import {
  ProformaBalanceSheetResult,
  ProformaBalanceSheetSavedConfig,
  ProformaBalanceSheetYear,
  ProformaFinancingConfig,
  ProformaFixedAssetsConfig,
  ProformaWorkingCapitalConfig,
} from '../../types/proformaBalanceSheet';
import { MacroBenchmarkComparison } from '../../tools/macroKluRegistry';
import { FormattedNumberInput } from '../common/FormattedNumberInput';
import {
  calculateHistoricalWorkingCapitalBaselines,
  calculateProformaBalanceSheet,
  generateProformaBalanceSheetAuditTrailText,
  generateProformaBalanceSheetMarkdownTable,
  generateProformaBalanceSheetTSV,
  getDefaultBalanceSheetConfigs,
} from '../../tools/proformaBalanceSheetCalculations';
import { formatIdr } from '../../utils/formatters';

interface ProFormaBalanceSheetSectionProps {
  project: ValuationProject;
  computedNeracaYears: ComputedNeracaYear[];
  macroBenchmark: MacroBenchmarkComparison;
  proFormaIncome: ProFormaIncomeStatementResult;
  proFormaBalanceSheet: ProformaBalanceSheetResult;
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
          {unit && <span className="text-[11px] text-slate-500 min-w-[26px]">{unit}</span>}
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

const formatIdrNbsp = (val: number): string =>
  formatIdr(val).replace(/^(-?)Rp /, '$1Rp\u00A0');

const formatAccountingIdr = (val: number): string => {
  const rounded = Math.round(val);
  if (rounded < 0) {
    return `(${formatIdrNbsp(Math.abs(rounded))})`;
  }
  return formatIdrNbsp(rounded);
};

export const ProFormaBalanceSheetSection: React.FC<ProFormaBalanceSheetSectionProps> = ({
  project,
  computedNeracaYears,
  macroBenchmark,
  proFormaIncome,
  proFormaBalanceSheet,
  onChangeProject,
}) => {
  const wcConfig = proFormaBalanceSheet.workingCapitalConfig;
  const faConfig = proFormaBalanceSheet.fixedAssetsConfig;
  const finConfig = proFormaBalanceSheet.financingConfig;
  const baselines = proFormaBalanceSheet.historicalWorkingCapitalBaselines;
  const useNwcSafetyGuard = proFormaBalanceSheet.useNwcSafetyGuard;
  const activeScenario =
    project.stage3.proformaBalanceSheetConfig?.activeScenario ?? 'Base Case';

  const [isDriversExpanded, setIsDriversExpanded] = useState(true);
  const [showDetailedAccounts, setShowDetailedAccounts] = useState(true);
  const [isAuditTrailExpanded, setIsAuditTrailExpanded] = useState(false);
  const [copiedType, setCopiedType] = useState<'md' | 'tsv' | 'audit' | null>(null);

  const defaultConfig = useMemo(() => {
    const histBaselines = calculateHistoricalWorkingCapitalBaselines(
      computedNeracaYears,
      project.stage1.historicalYears,
      macroBenchmark.macroReferenceYear
    );
    return getDefaultBalanceSheetConfigs(histBaselines, proFormaIncome);
  }, [
    computedNeracaYears,
    project.stage1.historicalYears,
    macroBenchmark.macroReferenceYear,
    proFormaIncome,
  ]);

  const currentScenarioData = useMemo(() => {
    if (activeScenario === 'Optimistis') return proFormaBalanceSheet.optimistic;
    if (activeScenario === 'Pesimistis') return proFormaBalanceSheet.pessimistic;
    return proFormaBalanceSheet.baseCase;
  }, [proFormaBalanceSheet, activeScenario]);

  const allYears: ProformaBalanceSheetYear[] = useMemo(
    () => [currentScenarioData.baseYearData, ...currentScenarioData.years],
    [currentScenarioData]
  );

  const lastProjectedYear =
    currentScenarioData.years[currentScenarioData.years.length - 1] ??
    currentScenarioData.baseYearData;

  const allYearsBalanced = useMemo(
    () => allYears.every((y) => y.neracaSeimbang),
    [allYears]
  );
  const balancedYearCount = useMemo(
    () => allYears.filter((y) => y.neracaSeimbang).length,
    [allYears]
  );
  const maxDiscrepancy = useMemo(
    () => Math.max(...allYears.map((y) => y.selisihNeraca)),
    [allYears]
  );

  const nwcAlertYears = useMemo(
    () => currentScenarioData.years.filter((y) => y.isNwcSpikeWarning),
    [currentScenarioData]
  );

  const persistBalanceSheetConfig = (nextConfig: ProformaBalanceSheetSavedConfig) => {
    const nextResult = calculateProformaBalanceSheet({
      yearsData: computedNeracaYears,
      fallbackHistoricalYears: project.stage1.historicalYears,
      referenceYear: macroBenchmark.macroReferenceYear,
      incomeResult: proFormaIncome,
      savedConfig: nextConfig,
      companyName: project.metadata.companyName,
    });

    onChangeProject((prev) => ({
      ...prev,
      stage3: {
        ...prev.stage3,
        proformaBalanceSheetConfig: nextConfig,
        proformaBalanceSheetResult: nextResult,
        proformaIncomeDrivers: prev.stage3.proformaIncomeDrivers
          ? {
              ...prev.stage3.proformaIncomeDrivers,
              capexPercentOfSales: nextConfig.fixedAssetsConfig.capexPercentOfSales,
              depreciationOnNewCapexPercent:
                nextConfig.fixedAssetsConfig.depreciationOnNewCapexPercent,
            }
          : prev.stage3.proformaIncomeDrivers,
        assumptions: {
          ...prev.stage3.assumptions,
          arDays: nextConfig.workingCapitalConfig.dsoDays,
          inventoryDays: nextConfig.workingCapitalConfig.dioDays,
          apDays: nextConfig.workingCapitalConfig.dpoDays,
          capexPctOfRevenue: nextConfig.fixedAssetsConfig.capexPercentOfSales,
          dividendPayoutRatioPct: nextConfig.financingConfig.dividendPayoutRatio,
        },
      },
    }));
  };

  const buildCurrentSavedConfig = (): ProformaBalanceSheetSavedConfig => ({
    workingCapitalConfig: { ...wcConfig },
    fixedAssetsConfig: { ...faConfig },
    financingConfig: { ...finConfig },
    useNwcSafetyGuard,
    activeScenario,
  });

  const updateWc = <K extends keyof ProformaWorkingCapitalConfig>(
    key: K,
    value: ProformaWorkingCapitalConfig[K]
  ) => {
    const cur = buildCurrentSavedConfig();
    persistBalanceSheetConfig({
      ...cur,
      workingCapitalConfig: {
        ...cur.workingCapitalConfig,
        [key]: value,
      },
    });
  };

  const updateFa = <K extends keyof ProformaFixedAssetsConfig>(
    key: K,
    value: ProformaFixedAssetsConfig[K]
  ) => {
    const cur = buildCurrentSavedConfig();
    persistBalanceSheetConfig({
      ...cur,
      fixedAssetsConfig: {
        ...cur.fixedAssetsConfig,
        [key]: value,
      },
    });
  };

  const updateFin = <K extends keyof ProformaFinancingConfig>(
    key: K,
    value: ProformaFinancingConfig[K]
  ) => {
    const cur = buildCurrentSavedConfig();
    persistBalanceSheetConfig({
      ...cur,
      financingConfig: {
        ...cur.financingConfig,
        [key]: value,
      },
    });
  };

  const toggleNwcSafetyGuard = () => {
    const cur = buildCurrentSavedConfig();
    persistBalanceSheetConfig({
      ...cur,
      useNwcSafetyGuard: !cur.useNwcSafetyGuard,
    });
  };

  const selectScenario = (scenario: 'Base Case' | 'Optimistis' | 'Pesimistis') => {
    const cur = buildCurrentSavedConfig();
    persistBalanceSheetConfig({
      ...cur,
      activeScenario: scenario,
    });
  };

  const handleResetToHistorical = () => {
    persistBalanceSheetConfig({
      ...defaultConfig,
      activeScenario,
    });
  };

  const handleCopy = (type: 'md' | 'tsv' | 'audit') => {
    let text = '';
    if (type === 'md') {
      text = generateProformaBalanceSheetMarkdownTable(
        currentScenarioData,
        project.metadata.companyName
      );
    } else if (type === 'tsv') {
      text = generateProformaBalanceSheetTSV(currentScenarioData);
    } else {
      text = generateProformaBalanceSheetAuditTrailText(
        proFormaBalanceSheet,
        project.metadata.companyName
      );
    }
    navigator.clipboard.writeText(text);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2000);
  };

  const currentCCC = wcConfig.dsoDays + wcConfig.dioDays - wcConfig.dpoDays;
  const firstProjYear = currentScenarioData.years[0]?.yearNumber ?? proFormaBalanceSheet.baseYear + 1;
  const endProjYear = lastProjectedYear.yearNumber;

  return (
    <div className="space-y-5">
      {/* Header & Copy Actions */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-slate-500">
              Modul 3C &middot; Neraca Pro-Forma &amp; Modal Kerja 5 Tahun (
              <span className="num">{firstProjYear}</span> s.d.{' '}
              <span className="num">{endProjYear}</span>) &middot; Basis T-1 SPT 8A:{' '}
              <span className="num font-semibold text-slate-800">
                {proFormaBalanceSheet.baseYear}
              </span>
            </div>
            <h2 className="text-base font-semibold text-slate-900 mt-1 flex items-center gap-2">
              <Scale className="w-4 h-4 text-blue-700" />
              Proyeksi Neraca Pro-Forma, Modal Kerja (NWC) &amp; Struktur Modal
            </h2>
            <p className="text-xs text-slate-600 mt-1 max-w-3xl">
              Terintegrasi penuh (3-Statement Model) dari Neraca Historis Lampiran 8A Basis T-1 (
              <span className="num font-medium text-slate-800">
                {proFormaBalanceSheet.baseYear}
              </span>
              ), Pendapatan Proyeksi, Laba Bersih (EAT), CapEx, dan Penyusutan dari modul sebelumnya.
              Keseimbangan neraca (<span className="font-medium text-slate-800">A = L + E</span>)
              dijaga melalui arus kas derivatif (Cash Plug).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleCopy('md')}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {copiedType === 'md' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span>{copiedType === 'md' ? 'Tersalin' : 'Salin Markdown'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleCopy('tsv')}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {copiedType === 'tsv' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span>{copiedType === 'tsv' ? 'Tersalin' : 'Salin Excel (TSV)'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleCopy('audit')}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {copiedType === 'audit' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <BookOpen className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span>{copiedType === 'audit' ? 'Tersalin' : 'Salin Audit Trail'}</span>
            </button>
          </div>
        </div>

        {/* 6 KPI Summary Cards (3x2 grid so large Rupiah values never wrap or clip) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-4 pt-4 border-t border-slate-200">
          <div className="p-3 rounded-md bg-slate-50 border border-slate-200 min-w-0">
            <div className="text-[11px] font-medium text-slate-500">
              Total Aktiva Akhir ({endProjYear})
            </div>
            <div className="text-base font-semibold text-slate-900 num mt-1 whitespace-nowrap">
              {formatIdrNbsp(lastProjectedYear.totalAktiva)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 num">
              CAGR 5-Thn: {currentScenarioData.cagrTotalAktiva >= 0 ? '+' : ''}
              {currentScenarioData.cagrTotalAktiva.toFixed(2)}% &middot; Basis T-1:{' '}
              {formatIdrNbsp(currentScenarioData.baseYearData.totalAktiva)}
            </div>
          </div>

          <div className="p-3 rounded-md bg-slate-50 border border-slate-200 min-w-0">
            <div className="text-[11px] font-medium text-slate-500">
              Total Ekuitas Akhir ({endProjYear})
            </div>
            <div className="text-base font-semibold text-slate-900 num mt-1 whitespace-nowrap">
              {formatIdrNbsp(lastProjectedYear.totalEkuitas)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 num">
              CAGR Ekuitas: {currentScenarioData.cagrTotalEkuitas >= 0 ? '+' : ''}
              {currentScenarioData.cagrTotalEkuitas.toFixed(2)}% &middot; ROE Akhir:{' '}
              {lastProjectedYear.returnOnEquity.toFixed(1)}%
            </div>
          </div>

          <div className="p-3 rounded-md bg-slate-50 border border-slate-200 min-w-0">
            <div className="text-[11px] font-medium text-slate-500">
              NWC Operasional Akhir ({endProjYear})
            </div>
            <div className="text-base font-semibold text-slate-900 num mt-1 whitespace-nowrap">
              {formatAccountingIdr(lastProjectedYear.nwcOperational)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 num">
              ΔNWC Akhir: {formatAccountingIdr(lastProjectedYear.deltaNWC)} &middot; Basis T-1:{' '}
              {formatAccountingIdr(currentScenarioData.baseYearData.nwcOperational)}
            </div>
          </div>

          <div className="p-3 rounded-md bg-slate-50 border border-slate-200 min-w-0">
            <div className="text-[11px] font-medium text-slate-500">
              Siklus Konversi Kas (CCC)
            </div>
            <div className="text-base font-semibold text-blue-700 num mt-1 whitespace-nowrap">
              {currentScenarioData.avgCCC} Hari
            </div>
            <div className="text-[11px] text-slate-500 mt-1 num">
              DSO {currentScenarioData.avgDSO} + DIO {currentScenarioData.avgDIO} &minus; DPO{' '}
              {currentScenarioData.avgDPO} (Hist: {baselines.avgCCC} hr)
            </div>
          </div>

          <div className="p-3 rounded-md bg-slate-50 border border-slate-200 min-w-0">
            <div className="text-[11px] font-medium text-slate-500">
              Likuiditas Minimum (Current Ratio)
            </div>
            <div
              className={`text-base font-semibold num mt-1 whitespace-nowrap ${
                currentScenarioData.minCurrentRatio >= 1.5 ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {currentScenarioData.minCurrentRatio.toFixed(2)}x
            </div>
            <div className="text-[11px] text-slate-500 mt-1 num">
              {currentScenarioData.minCurrentRatio >= 1.5
                ? 'Memadai (≥ 1,50x) · Going Concern Aman'
                : 'Di bawah 1,50x · Perlu Tinjau Likuiditas'}
            </div>
          </div>

          <div
            className={`p-3 rounded-md border min-w-0 ${
              currentScenarioData.maxDER <= 4.0
                ? 'bg-emerald-50/60 border-emerald-200'
                : 'bg-red-50/70 border-red-200'
            }`}
          >
            <div className="text-[11px] font-medium text-slate-600">
              Maks. DER vs PMK 169/2015
            </div>
            <div
              className={`text-base font-semibold num mt-1 whitespace-nowrap ${
                currentScenarioData.maxDER <= 4.0 ? 'text-emerald-800' : 'text-red-700'
              }`}
            >
              {currentScenarioData.maxDER.toFixed(2)}x{' '}
              <span className="text-xs font-medium">/ 4,00x</span>
            </div>
            <div className="text-[11px] text-slate-600 mt-1">
              {currentScenarioData.maxDER <= 4.0
                ? 'Patuh PMK 169 (≤ 4:1) · Beban Bunga Deductible'
                : 'Melebihi 4:1 · Risiko Koreksi Fiskal Bunga'}
            </div>
          </div>
        </div>
      </div>

      {/* Per-Year Balance Equilibrium Strip (Total Aset vs Total Liabilitas + Ekuitas) */}
      <div className="bg-white border border-slate-200 rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            {allYearsBalanced ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wide">
              Indikator Keseimbangan Neraca per Tahun (Total Aset vs Total Liabilitas + Ekuitas —{' '}
              {activeScenario})
            </h3>
          </div>
          <span
            className={`text-xs font-semibold px-2.5 py-0.5 rounded border ${
              allYearsBalanced
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {allYearsBalanced
              ? `Seimbang Penuh ${balancedYearCount}/${allYears.length} Tahun (Δ = Rp 0)`
              : `Selisih Terdeteksi (${balancedYearCount}/${allYears.length} Seimbang · Maks Δ ${formatIdrNbsp(maxDiscrepancy)})`}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {allYears.map((yr) => (
            <div
              key={yr.yearNumber}
              className={`p-2.5 rounded-md border text-[11px] ${
                yr.neracaSeimbang
                  ? 'bg-slate-50/70 border-slate-200'
                  : 'bg-red-50 border-red-300'
              }`}
            >
              <div className="flex items-center justify-between gap-1 font-semibold text-slate-900">
                <span className="num truncate">{yr.label}</span>
                {yr.neracaSeimbang ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                )}
              </div>
              <div className="mt-1.5 space-y-0.5 text-[10px]">
                <div className="flex justify-between gap-1 text-slate-600">
                  <span>Aset:</span>
                  <span className="num font-medium text-slate-900 whitespace-nowrap">
                    {formatIdrNbsp(yr.totalAktiva)}
                  </span>
                </div>
                <div className="flex justify-between gap-1 text-slate-600">
                  <span>Pasiva:</span>
                  <span className="num font-medium text-slate-900 whitespace-nowrap">
                    {formatIdrNbsp(yr.totalKewajibanDanEkuitas)}
                  </span>
                </div>
                <div className="flex justify-between gap-1 pt-1 border-t border-slate-200/80">
                  <span className="text-slate-500">Selisih (Δ):</span>
                  <span
                    className={`num font-semibold whitespace-nowrap ${
                      yr.neracaSeimbang ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {yr.neracaSeimbang ? 'Rp\u00A00' : formatIdrNbsp(yr.selisihNeraca)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Collapsible Balance Sheet & NWC Assumption Controls (Uniform Two-Way Synced Sliders) */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div
          onClick={() => setIsDriversExpanded((v) => !v)}
          className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 cursor-pointer hover:bg-slate-100/70 transition-colors"
        >
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-blue-700" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Pengaturan Asumsi Modal Kerja (NWC), Aset Tetap &amp; Struktur Pendanaan
              </h3>
              <p className="text-[11px] text-slate-500">
                Seluruh parameter rasio &amp; hari menggunakan kontrol sinkron dua arah (slider +
                input angka). Perubahan langsung memperbarui Neraca Pro-Forma dan FCFF Tahap 4.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleResetToHistorical();
              }}
              className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded inline-flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" />
              Reset ke Historis SPT 8A
            </button>
            {isDriversExpanded ? (
              <ChevronUp className="w-4 h-4 text-slate-500" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500" />
            )}
          </div>
        </div>

        {isDriversExpanded && (
          <div className="p-5 space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Group 1: Working Capital & CCC */}
              <div className="space-y-3.5 p-4 rounded-lg border border-slate-200 bg-slate-50/40">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                    <Wallet className="w-3.5 h-3.5 text-blue-700" />
                    <span>1. Modal Kerja &amp; Siklus Kas (NWC)</span>
                  </div>
                  <span className="text-[11px] font-semibold text-blue-700 num">
                    CCC: {currentCCC} hr
                  </span>
                </div>

                <SyncedSliderControl
                  label="DSO — Perputaran Piutang"
                  value={wcConfig.dsoDays}
                  onChange={(v) => updateWc('dsoDays', Math.max(0, Math.round(v)))}
                  min={0}
                  max={180}
                  step={1}
                  inputMin={0}
                  inputMax={365}
                  unit="Hari"
                  helperLeft={`Rata-rata Historis 8A: ${baselines.avgDSO} hari`}
                  helperRight="Wajar: 30–90 hr"
                />

                <SyncedSliderControl
                  label="DIO — Perputaran Persediaan"
                  value={wcConfig.dioDays}
                  onChange={(v) => updateWc('dioDays', Math.max(0, Math.round(v)))}
                  min={0}
                  max={180}
                  step={1}
                  inputMin={0}
                  inputMax={365}
                  unit="Hari"
                  helperLeft={`Rata-rata Historis 8A: ${baselines.avgDIO} hari`}
                  helperRight="Basis HPP"
                />

                <SyncedSliderControl
                  label="DPO — Perputaran Hutang Usaha"
                  value={wcConfig.dpoDays}
                  onChange={(v) => updateWc('dpoDays', Math.max(0, Math.round(v)))}
                  min={0}
                  max={180}
                  step={1}
                  inputMin={0}
                  inputMax={365}
                  unit="Hari"
                  helperLeft={`Rata-rata Historis 8A: ${baselines.avgDPO} hari`}
                  helperRight="Basis HPP"
                />

                <SyncedSliderControl
                  label="Aktiva Lancar Lain (% Sales)"
                  value={wcConfig.otherCurrentAssetsPercentOfSales}
                  onChange={(v) =>
                    updateWc('otherCurrentAssetsPercentOfSales', Number(Math.max(0, v).toFixed(2)))
                  }
                  min={0}
                  max={15}
                  step={0.2}
                  inputMin={0}
                  inputMax={50}
                  unit="%"
                  helperLeft="Uang muka & beban dibayar di muka"
                />

                <SyncedSliderControl
                  label="Kewajiban Lancar Lain (% Sales)"
                  value={wcConfig.otherCurrentLiabilitiesPercentOfSales}
                  onChange={(v) =>
                    updateWc(
                      'otherCurrentLiabilitiesPercentOfSales',
                      Number(Math.max(0, v).toFixed(2))
                    )
                  }
                  min={0}
                  max={15}
                  step={0.2}
                  inputMin={0}
                  inputMax={50}
                  unit="%"
                  helperLeft="Biaya akrual & utang pajak lancar"
                />
              </div>

              {/* Group 2: Fixed Assets & CapEx */}
              <div className="space-y-3.5 p-4 rounded-lg border border-slate-200 bg-slate-50/40">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                    <Layers className="w-3.5 h-3.5 text-blue-700" />
                    <span>2. Aset Tetap &amp; Belanja Modal</span>
                  </div>
                  <span className="text-[11px] font-medium text-slate-500">Tersinkron Laba Rugi</span>
                </div>

                <SyncedSliderControl
                  label="Belanja Modal / CapEx (% Sales)"
                  value={faConfig.capexPercentOfSales}
                  onChange={(v) =>
                    updateFa('capexPercentOfSales', Number(Math.max(0, v).toFixed(2)))
                  }
                  min={0}
                  max={20}
                  step={0.5}
                  inputMin={0}
                  inputMax={60}
                  unit="%"
                  helperLeft="Sinkron dengan modul Laba Rugi & FCFF"
                  helperRight={`Thn T: ${formatIdrNbsp(currentScenarioData.years[0]?.capex ?? 0)}`}
                />

                <SyncedSliderControl
                  label="Penyusutan CapEx Baru (%/Thn)"
                  value={faConfig.depreciationOnNewCapexPercent}
                  onChange={(v) =>
                    updateFa('depreciationOnNewCapexPercent', Number(Math.max(0, v).toFixed(2)))
                  }
                  min={0}
                  max={33.5}
                  step={0.5}
                  inputMin={0}
                  inputMax={50}
                  unit="%"
                  helperLeft="Garis lurus (12,5% = umur 8 thn)"
                />

                <SyncedSliderControl
                  label="Pertumbuhan Aset Tidak Lancar Lain"
                  value={faConfig.otherNonCurrentAssetsGrowthPct}
                  onChange={(v) =>
                    updateFa('otherNonCurrentAssetsGrowthPct', Number(v.toFixed(2)))
                  }
                  min={-5}
                  max={15}
                  step={0.5}
                  inputMin={-50}
                  inputMax={50}
                  unit="%/Thn"
                  helperLeft="Investasi jk. panjang, pajak tangguhan, dll."
                />

                {/* Upstream Linkage Read-Only Box */}
                <div className="p-3 rounded-md bg-white border border-slate-200 space-y-1.5 text-[11px]">
                  <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                    <span>Keterkaitan Otomatis Modul Sebelumnya</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Penyusutan Eksisting / Thn:</span>
                    <span className="num font-semibold text-slate-900 whitespace-nowrap">
                      {formatIdrNbsp(faConfig.annualDepreciationBase)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Total EAT 5-Thn ({activeScenario}):</span>
                    <span className="num font-semibold text-emerald-700 whitespace-nowrap">
                      {formatIdrNbsp(
                        currentScenarioData.years.reduce((s, y) => s + y.netIncome, 0)
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Aset Tetap Neto Basis T-1:</span>
                    <span className="num font-semibold text-slate-900 whitespace-nowrap">
                      {formatIdrNbsp(currentScenarioData.baseYearData.asetTetapBersih)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Group 3: Financing, Debt & Dividends */}
              <div className="space-y-3.5 p-4 rounded-lg border border-slate-200 bg-slate-50/40">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                    <Landmark className="w-3.5 h-3.5 text-blue-700" />
                    <span>3. Struktur Modal, Utang &amp; Dividen</span>
                  </div>
                  <span className="text-[11px] font-medium text-slate-500">PMK 169 ≤ 4:1</span>
                </div>

                <SyncedSliderControl
                  label="Dividend Payout Ratio (DPR)"
                  value={finConfig.dividendPayoutRatio}
                  onChange={(v) =>
                    updateFin('dividendPayoutRatio', Number(Math.max(0, Math.min(100, v)).toFixed(1)))
                  }
                  min={0}
                  max={100}
                  step={5}
                  inputMin={0}
                  inputMax={100}
                  unit="%"
                  helperLeft="% dari Laba Bersih (jika EAT > 0)"
                />

                <SyncedSliderControl
                  label="Pelunasan Utang Jk. Panjang"
                  value={finConfig.longTermDebtRepaymentRate}
                  onChange={(v) =>
                    updateFin(
                      'longTermDebtRepaymentRate',
                      Number(Math.max(0, Math.min(100, v)).toFixed(1))
                    )
                  }
                  min={0}
                  max={50}
                  step={1}
                  inputMin={0}
                  inputMax={100}
                  unit="%/Thn"
                  helperLeft="Amortisasi pokok utang bank jangka panjang"
                />

                <SyncedSliderControl
                  label="Porsi CapEx Didanai Utang Baru"
                  value={finConfig.newDebtBorrowingPercentOfCapex}
                  onChange={(v) =>
                    updateFin(
                      'newDebtBorrowingPercentOfCapex',
                      Number(Math.max(0, Math.min(100, v)).toFixed(1))
                    )
                  }
                  min={0}
                  max={100}
                  step={5}
                  inputMin={0}
                  inputMax={100}
                  unit="%"
                  helperLeft="Penarikan kredit investasi baru atas CapEx"
                />

                <SyncedSliderControl
                  label="Utang Bank Jk. Pendek / KMK"
                  value={finConfig.shortTermBankDebtPercentOfSales}
                  onChange={(v) =>
                    updateFin(
                      'shortTermBankDebtPercentOfSales',
                      Number(Math.max(0, v).toFixed(2))
                    )
                  }
                  min={0}
                  max={25}
                  step={0.5}
                  inputMin={0}
                  inputMax={60}
                  unit="% Sales"
                  helperLeft="Fasilitas kredit modal kerja terhadap omzet"
                />

                <div className="space-y-1 pt-1 border-t border-slate-200/80">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs text-slate-700 font-medium">
                      Tambahan Setoran Modal (Rp/Thn)
                    </label>
                    <FormattedNumberInput
                      value={finConfig.paidInCapitalAddition}
                      min={0}
                      onChange={(val) => updateFin('paidInCapitalAddition', Math.max(0, val))}
                      className="w-40 h-7 px-2 text-xs font-semibold text-right"
                    />
                  </div>
                  <p className="text-[10px] text-slate-500">
                    Default Rp 0 (tidak ada penambahan modal disetor baru selama masa proyeksi).
                  </p>
                </div>
              </div>
            </div>

            {/* NWC Safety Guard Switch Strip */}
            <div
              className={`p-3.5 rounded-lg border flex flex-wrap items-center justify-between gap-3 ${
                useNwcSafetyGuard
                  ? 'bg-blue-50/50 border-blue-200'
                  : 'bg-amber-50/60 border-amber-200'
              }`}
            >
              <div className="flex items-start gap-2.5 max-w-3xl">
                <ShieldCheck
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    useNwcSafetyGuard ? 'text-blue-700' : 'text-amber-700'
                  }`}
                />
                <div className="text-xs">
                  <div className="font-semibold text-slate-900">
                    Penanganan Otomatis Perubahan NWC (NWC Safety Guard):{' '}
                    <span className={useNwcSafetyGuard ? 'text-blue-700' : 'text-amber-800'}>
                      {useNwcSafetyGuard ? 'AKTIF (Direkomendasikan)' : 'NONAKTIF (Standar Konvensional)'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                    {useNwcSafetyGuard
                      ? 'Mencegah lonjakan arus kas keluar semu pada tahun pertama bila NWC Basis T-1 bernilai negatif/nol (pendekatan incremental ΔRevenue × Rasio NWC) serta menerapkan guardrail maksimal 50% EBIT agar arus kas operasional tetap wajar.'
                      : 'Menggunakan selisih mutlak langsung (ΔNWC = NWC_t − NWC_{t-1}) tanpa batas pengaman. Perhatikan kemungkinan lonjakan ΔNWC di tahun pertama bila NWC Basis T-1 negatif.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={toggleNwcSafetyGuard}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
                  useNwcSafetyGuard
                    ? 'bg-blue-700 text-white border-blue-700 hover:bg-blue-800'
                    : 'bg-white text-amber-900 border-amber-400 hover:bg-amber-100'
                }`}
              >
                {useNwcSafetyGuard ? 'Nonaktifkan Guardrail' : 'Aktifkan Safety Guard'}
              </button>
            </div>

            {nwcAlertYears.length > 0 && (
              <div className="p-3 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">
                    Catatan Penyesuaian ΔNWC ({nwcAlertYears.map((y) => y.yearNumber).join(', ')}):
                  </span>{' '}
                  {nwcAlertYears[0].nwcWarningMessage}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main 7-Section Pro-Forma Balance Sheet Matrix Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-700 mr-1">Skenario Neraca:</span>
            {(['Base Case', 'Optimistis', 'Pesimistis'] as const).map((sc) => (
              <button
                key={sc}
                type="button"
                onClick={() => selectScenario(sc)}
                className={`px-3 py-1 text-xs font-medium rounded border transition-colors ${
                  activeScenario === sc
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {sc}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showDetailedAccounts}
              onChange={(e) => setShowDetailedAccounts(e.target.checked)}
              className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span>Tampilkan Rincian Subkomponen &amp; Arus Kas Derivatif</span>
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-600">
                <th className="py-2.5 px-4 font-semibold min-w-[260px] sticky left-0 bg-slate-100/95 z-10">
                  Pos Neraca Pro-Forma &amp; Rasio (Rp)
                </th>
                {allYears.map((yr, idx) => (
                  <th
                    key={yr.yearNumber}
                    className={`py-2.5 px-3.5 text-right font-semibold num whitespace-nowrap ${
                      idx === 0 ? 'bg-slate-200/60 text-slate-800' : ''
                    }`}
                  >
                    {yr.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {/* SECTION I: AKTIVA LANCAR */}
              <tr className="bg-slate-50">
                <td
                  colSpan={allYears.length + 1}
                  className="py-2 px-4 text-[11px] font-bold tracking-wide text-slate-700 uppercase"
                >
                  I. Aktiva Lancar (Current Assets)
                </td>
              </tr>
              {showDetailedAccounts && (
                <>
                  <tr className="hover:bg-slate-50/70">
                    <td className="py-2 px-4 pl-7 text-slate-700">Kas dan Setara Kas (Cash Plug)</td>
                    {allYears.map((y, i) => (
                      <td
                        key={y.yearNumber}
                        className={`py-2 px-3.5 text-right num whitespace-nowrap ${
                          i === 0 ? 'bg-slate-50/70 text-slate-600' : 'text-slate-900'
                        }`}
                      >
                        {formatAccountingIdr(y.kasDanSetaraKas)}
                      </td>
                    ))}
                  </tr>
                  <tr className="hover:bg-slate-50/70">
                    <td className="py-2 px-4 pl-7 text-slate-700">Piutang Usaha</td>
                    {allYears.map((y, i) => (
                      <td
                        key={y.yearNumber}
                        className={`py-2 px-3.5 text-right num whitespace-nowrap ${
                          i === 0 ? 'bg-slate-50/70 text-slate-600' : 'text-slate-900'
                        }`}
                      >
                        {formatAccountingIdr(y.piutangUsaha)}
                      </td>
                    ))}
                  </tr>
                  <tr className="hover:bg-slate-50/70">
                    <td className="py-2 px-4 pl-7 text-slate-700">Persediaan</td>
                    {allYears.map((y, i) => (
                      <td
                        key={y.yearNumber}
                        className={`py-2 px-3.5 text-right num whitespace-nowrap ${
                          i === 0 ? 'bg-slate-50/70 text-slate-600' : 'text-slate-900'
                        }`}
                      >
                        {formatAccountingIdr(y.persediaan)}
                      </td>
                    ))}
                  </tr>
                  <tr className="hover:bg-slate-50/70">
                    <td className="py-2 px-4 pl-7 text-slate-700">Aktiva Lancar Lainnya</td>
                    {allYears.map((y, i) => (
                      <td
                        key={y.yearNumber}
                        className={`py-2 px-3.5 text-right num whitespace-nowrap ${
                          i === 0 ? 'bg-slate-50/70 text-slate-600' : 'text-slate-900'
                        }`}
                      >
                        {formatAccountingIdr(y.aktivaLancarLainnya)}
                      </td>
                    ))}
                  </tr>
                </>
              )}
              <tr className="bg-slate-50/80 font-semibold text-slate-900">
                <td className="py-2 px-4">Jumlah Aktiva Lancar</td>
                {allYears.map((y, i) => (
                  <td
                    key={y.yearNumber}
                    className={`py-2 px-3.5 text-right num whitespace-nowrap ${
                      i === 0 ? 'bg-slate-100/70' : ''
                    }`}
                  >
                    {formatAccountingIdr(y.totalAktivaLancar)}
                  </td>
                ))}
              </tr>

              {/* SECTION II: AKTIVA TIDAK LANCAR */}
              <tr className="bg-slate-50">
                <td
                  colSpan={allYears.length + 1}
                  className="py-2 px-4 text-[11px] font-bold tracking-wide text-slate-700 uppercase"
                >
                  II. Aktiva Tidak Lancar (Non-Current Assets)
                </td>
              </tr>
              {showDetailedAccounts && (
                <>
                  <tr className="hover:bg-slate-50/70">
                    <td className="py-2 px-4 pl-7 text-slate-700">Aset Tetap Bruto</td>
                    {allYears.map((y, i) => (
                      <td
                        key={y.yearNumber}
                        className={`py-2 px-3.5 text-right num whitespace-nowrap ${
                          i === 0 ? 'bg-slate-50/70 text-slate-600' : 'text-slate-900'
                        }`}
                      >
                        {formatAccountingIdr(y.asetTetapBruto)}
                      </td>
                    ))}
                  </tr>
                  <tr className="hover:bg-slate-50/70">
                    <td className="py-2 px-4 pl-7 text-slate-600">(&minus;) Akumulasi Penyusutan</td>
                    {allYears.map((y, i) => (
                      <td
                        key={y.yearNumber}
                        className={`py-2 px-3.5 text-right num whitespace-nowrap ${
                          i === 0 ? 'bg-slate-50/70 text-slate-500' : 'text-slate-600'
                        }`}
                      >
                        {formatAccountingIdr(-Math.abs(y.akumulasiPenyusutan))}
                      </td>
                    ))}
                  </tr>
                  <tr className="hover:bg-slate-50/70">
                    <td className="py-2 px-4 pl-7 font-medium text-slate-800">
                      Aset Tetap Bersih (Net PP&amp;E)
                    </td>
                    {allYears.map((y, i) => (
                      <td
                        key={y.yearNumber}
                        className={`py-2 px-3.5 text-right num font-medium whitespace-nowrap ${
                          i === 0 ? 'bg-slate-50/70 text-slate-700' : 'text-slate-900'
                        }`}
                      >
                        {formatAccountingIdr(y.asetTetapBersih)}
                      </td>
                    ))}
                  </tr>
                  <tr className="hover:bg-slate-50/70">
                    <td className="py-2 px-4 pl-7 text-slate-700">Aktiva Tidak Lancar Lainnya</td>
                    {allYears.map((y, i) => (
                      <td
                        key={y.yearNumber}
                        className={`py-2 px-3.5 text-right num whitespace-nowrap ${
                          i === 0 ? 'bg-slate-50/70 text-slate-600' : 'text-slate-900'
                        }`}
                      >
                        {formatAccountingIdr(y.aktivaTidakLancarLainnya)}
                      </td>
                    ))}
                  </tr>
                </>
              )}
              <tr className="bg-slate-50/80 font-semibold text-slate-900">
                <td className="py-2 px-4">Jumlah Aktiva Tidak Lancar</td>
                {allYears.map((y, i) => (
                  <td
                    key={y.yearNumber}
                    className={`py-2 px-3.5 text-right num whitespace-nowrap ${
                      i === 0 ? 'bg-slate-100/70' : ''
                    }`}
                  >
                    {formatAccountingIdr(y.totalAktivaTidakLancar)}
                  </td>
                ))}
              </tr>

              {/* TOTAL AKTIVA */}
              <tr className="bg-blue-50/80 font-bold text-blue-950 border-y-2 border-blue-200">
                <td className="py-2.5 px-4 uppercase tracking-wide text-[11px]">
                  Total Aktiva (Total Assets)
                </td>
                {allYears.map((y) => (
                  <td
                    key={y.yearNumber}
                    className="py-2.5 px-3.5 text-right num whitespace-nowrap"
                  >
                    {formatAccountingIdr(y.totalAktiva)}
                  </td>
                ))}
              </tr>

              {/* SECTION III: KEWAJIBAN LANCAR */}
              <tr className="bg-slate-50">
                <td
                  colSpan={allYears.length + 1}
                  className="py-2 px-4 text-[11px] font-bold tracking-wide text-slate-700 uppercase"
                >
                  III. Kewajiban Lancar (Current Liabilities)
                </td>
              </tr>
              {showDetailedAccounts && (
                <>
                  <tr className="hover:bg-slate-50/70">
                    <td className="py-2 px-4 pl-7 text-slate-700">Hutang Usaha</td>
                    {allYears.map((y, i) => (
                      <td
                        key={y.yearNumber}
                        className={`py-2 px-3.5 text-right num whitespace-nowrap ${
                          i === 0 ? 'bg-slate-50/70 text-slate-600' : 'text-slate-900'
                        }`}
                      >
                        {formatAccountingIdr(y.hutangUsaha)}
                      </td>
                    ))}
                  </tr>
                  <tr className="hover:bg-slate-50/70">
                    <td className="py-2 px-4 pl-7 text-slate-700">
                      Hutang Bank Jangka Pendek (KMK)
                    </td>
                    {allYears.map((y, i) => (
                      <td
                        key={y.yearNumber}
                        className={`py-2 px-3.5 text-right num whitespace-nowrap ${
                          i === 0 ? 'bg-slate-50/70 text-slate-600' : 'text-slate-900'
                        }`}
                      >
                        {formatAccountingIdr(y.hutangBankJangkaPendek)}
                      </td>
                    ))}
                  </tr>
                  <tr className="hover:bg-slate-50/70">
                    <td className="py-2 px-4 pl-7 text-slate-700">Kewajiban Lancar Lainnya</td>
                    {allYears.map((y, i) => (
                      <td
                        key={y.yearNumber}
                        className={`py-2 px-3.5 text-right num whitespace-nowrap ${
                          i === 0 ? 'bg-slate-50/70 text-slate-600' : 'text-slate-900'
                        }`}
                      >
                        {formatAccountingIdr(y.kewajibanLancarLainnya)}
                      </td>
                    ))}
                  </tr>
                </>
              )}
              <tr className="bg-slate-50/80 font-semibold text-slate-900">
                <td className="py-2 px-4">Jumlah Kewajiban Lancar</td>
                {allYears.map((y, i) => (
                  <td
                    key={y.yearNumber}
                    className={`py-2 px-3.5 text-right num whitespace-nowrap ${
                      i === 0 ? 'bg-slate-100/70' : ''
                    }`}
                  >
                    {formatAccountingIdr(y.totalKewajibanLancar)}
                  </td>
                ))}
              </tr>

              {/* SECTION IV: KEWAJIBAN TIDAK LANCAR */}
              <tr className="bg-slate-50">
                <td
                  colSpan={allYears.length + 1}
                  className="py-2 px-4 text-[11px] font-bold tracking-wide text-slate-700 uppercase"
                >
                  IV. Kewajiban Tidak Lancar (Non-Current Liabilities)
                </td>
              </tr>
              {showDetailedAccounts && (
                <>
                  <tr className="hover:bg-slate-50/70">
                    <td className="py-2 px-4 pl-7 text-slate-700">Hutang Bank Jangka Panjang</td>
                    {allYears.map((y, i) => (
                      <td
                        key={y.yearNumber}
                        className={`py-2 px-3.5 text-right num whitespace-nowrap ${
                          i === 0 ? 'bg-slate-50/70 text-slate-600' : 'text-slate-900'
                        }`}
                      >
                        {formatAccountingIdr(y.hutangBankJangkaPanjang)}
                      </td>
                    ))}
                  </tr>
                  <tr className="hover:bg-slate-50/70">
                    <td className="py-2 px-4 pl-7 text-slate-700">
                      Kewajiban Tidak Lancar Lainnya
                    </td>
                    {allYears.map((y, i) => (
                      <td
                        key={y.yearNumber}
                        className={`py-2 px-3.5 text-right num whitespace-nowrap ${
                          i === 0 ? 'bg-slate-50/70 text-slate-600' : 'text-slate-900'
                        }`}
                      >
                        {formatAccountingIdr(y.kewajibanTidakLancarLainnya)}
                      </td>
                    ))}
                  </tr>
                </>
              )}
              <tr className="bg-slate-50/80 font-semibold text-slate-900">
                <td className="py-2 px-4">Jumlah Kewajiban Tidak Lancar</td>
                {allYears.map((y, i) => (
                  <td
                    key={y.yearNumber}
                    className={`py-2 px-3.5 text-right num whitespace-nowrap ${
                      i === 0 ? 'bg-slate-100/70' : ''
                    }`}
                  >
                    {formatAccountingIdr(y.totalKewajibanTidakLancar)}
                  </td>
                ))}
              </tr>
              <tr className="bg-slate-100/70 font-semibold text-slate-900">
                <td className="py-2 px-4">Total Kewajiban (Total Liabilities)</td>
                {allYears.map((y) => (
                  <td key={y.yearNumber} className="py-2 px-3.5 text-right num whitespace-nowrap">
                    {formatAccountingIdr(y.totalKewajiban)}
                  </td>
                ))}
              </tr>

              {/* SECTION V: EKUITAS */}
              <tr className="bg-slate-50">
                <td
                  colSpan={allYears.length + 1}
                  className="py-2 px-4 text-[11px] font-bold tracking-wide text-slate-700 uppercase"
                >
                  V. Ekuitas (Shareholders&apos; Equity)
                </td>
              </tr>
              {showDetailedAccounts && (
                <>
                  <tr className="hover:bg-slate-50/70">
                    <td className="py-2 px-4 pl-7 text-slate-700">Modal Saham Disetor</td>
                    {allYears.map((y, i) => (
                      <td
                        key={y.yearNumber}
                        className={`py-2 px-3.5 text-right num whitespace-nowrap ${
                          i === 0 ? 'bg-slate-50/70 text-slate-600' : 'text-slate-900'
                        }`}
                      >
                        {formatAccountingIdr(y.modalSaham)}
                      </td>
                    ))}
                  </tr>
                  <tr className="hover:bg-slate-50/70">
                    <td className="py-2 px-4 pl-7 text-slate-700">
                      Saldo Laba (Retained Earnings)
                    </td>
                    {allYears.map((y, i) => (
                      <td
                        key={y.yearNumber}
                        className={`py-2 px-3.5 text-right num whitespace-nowrap ${
                          i === 0 ? 'bg-slate-50/70 text-slate-600' : 'text-slate-900'
                        }`}
                      >
                        {formatAccountingIdr(y.saldoLaba)}
                      </td>
                    ))}
                  </tr>
                  <tr className="hover:bg-slate-50/70">
                    <td className="py-2 px-4 pl-7 text-slate-500">
                      &nbsp;&nbsp;Memo: Dividen Dibagikan Tahun Berjalan
                    </td>
                    {allYears.map((y, i) => (
                      <td
                        key={y.yearNumber}
                        className={`py-2 px-3.5 text-right num whitespace-nowrap text-slate-500 ${
                          i === 0 ? 'bg-slate-50/70' : ''
                        }`}
                      >
                        {i === 0 ? '—' : formatAccountingIdr(-y.dividenTahunIni)}
                      </td>
                    ))}
                  </tr>
                  <tr className="hover:bg-slate-50/70">
                    <td className="py-2 px-4 pl-7 text-slate-700">Ekuitas Lain-Lain</td>
                    {allYears.map((y, i) => (
                      <td
                        key={y.yearNumber}
                        className={`py-2 px-3.5 text-right num whitespace-nowrap ${
                          i === 0 ? 'bg-slate-50/70 text-slate-600' : 'text-slate-900'
                        }`}
                      >
                        {formatAccountingIdr(y.ekuitasLainLain)}
                      </td>
                    ))}
                  </tr>
                </>
              )}
              <tr className="bg-slate-100/70 font-semibold text-slate-900">
                <td className="py-2 px-4">Total Ekuitas (Total Equity)</td>
                {allYears.map((y) => (
                  <td key={y.yearNumber} className="py-2 px-3.5 text-right num whitespace-nowrap">
                    {formatAccountingIdr(y.totalEkuitas)}
                  </td>
                ))}
              </tr>

              {/* TOTAL PASIVA */}
              <tr className="bg-blue-50/80 font-bold text-blue-950 border-y-2 border-blue-200">
                <td className="py-2.5 px-4 uppercase tracking-wide text-[11px]">
                  Total Pasiva (Kewajiban &amp; Ekuitas)
                </td>
                {allYears.map((y) => (
                  <td
                    key={y.yearNumber}
                    className="py-2.5 px-3.5 text-right num whitespace-nowrap"
                  >
                    {formatAccountingIdr(y.totalKewajibanDanEkuitas)}
                  </td>
                ))}
              </tr>

              {/* BALANCE EQUILIBRIUM VALIDATION ROW */}
              <tr className={allYearsBalanced ? 'bg-emerald-50/70' : 'bg-red-50/70'}>
                <td className="py-2 px-4 font-semibold text-slate-900">
                  Cek Keseimbangan Neraca (|Total Aktiva &minus; Total Pasiva|)
                </td>
                {allYears.map((y) => (
                  <td
                    key={y.yearNumber}
                    className={`py-2 px-3.5 text-right num font-semibold whitespace-nowrap ${
                      y.neracaSeimbang ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {y.neracaSeimbang ? 'Rp\u00A00 (OK)' : formatIdrNbsp(y.selisihNeraca)}
                  </td>
                ))}
              </tr>

              {/* SECTION VI: WORKING CAPITAL & CCC */}
              <tr className="bg-slate-50">
                <td
                  colSpan={allYears.length + 1}
                  className="py-2 px-4 text-[11px] font-bold tracking-wide text-slate-700 uppercase"
                >
                  VI. Analisis Modal Kerja (NWC) &amp; Cash Conversion Cycle (CCC)
                </td>
              </tr>
              <tr className="hover:bg-slate-50/70">
                <td className="py-2 px-4 pl-7 text-slate-700">
                  Modal Kerja Bersih (NWC Akuntansi)
                </td>
                {allYears.map((y) => (
                  <td key={y.yearNumber} className="py-2 px-3.5 text-right num whitespace-nowrap">
                    {formatAccountingIdr(y.nwc)}
                  </td>
                ))}
              </tr>
              <tr className="hover:bg-slate-50/70">
                <td className="py-2 px-4 pl-7 font-medium text-slate-800">
                  NWC Operasional (excl. Kas &amp; Utang Bank)
                </td>
                {allYears.map((y) => (
                  <td
                    key={y.yearNumber}
                    className="py-2 px-3.5 text-right num font-medium whitespace-nowrap"
                  >
                    {formatAccountingIdr(y.nwcOperational)}
                  </td>
                ))}
              </tr>
              <tr className="hover:bg-slate-50/70">
                <td className="py-2 px-4 pl-7 font-medium text-slate-800">
                  Perubahan NWC Operasional (ΔNWC — Input FCFF)
                </td>
                {allYears.map((y, i) => (
                  <td
                    key={y.yearNumber}
                    className={`py-2 px-3.5 text-right num whitespace-nowrap ${
                      y.isNwcSpikeWarning ? 'text-amber-700 font-semibold' : 'text-slate-900'
                    }`}
                    title={y.nwcWarningMessage || undefined}
                  >
                    {i === 0 ? '—' : formatAccountingIdr(y.deltaNWC)}
                    {y.deltaNWCMethod && y.deltaNWCMethod !== 'standard' && (
                      <span className="ml-1 text-[10px] font-semibold uppercase text-amber-700">
                        [{y.deltaNWCMethod === 'incremental' ? 'Inc' : 'Cap'}]
                      </span>
                    )}
                  </td>
                ))}
              </tr>
              <tr className="hover:bg-slate-50/70">
                <td className="py-2 px-4 pl-7 text-slate-600">
                  DSO / DIO / DPO (Hari)
                </td>
                {allYears.map((y) => (
                  <td
                    key={y.yearNumber}
                    className="py-2 px-3.5 text-right num text-slate-600 whitespace-nowrap"
                  >
                    {y.dso} / {y.dio} / {y.dpo}
                  </td>
                ))}
              </tr>
              <tr className="bg-slate-50/80 font-semibold text-slate-900">
                <td className="py-2 px-4">Cash Conversion Cycle (CCC = DSO + DIO &minus; DPO)</td>
                {allYears.map((y) => (
                  <td key={y.yearNumber} className="py-2 px-3.5 text-right num whitespace-nowrap">
                    {y.cashConversionCycle} Hari
                  </td>
                ))}
              </tr>

              {/* DERIVATIVE CASH FLOW (IF DETAILED) */}
              {showDetailedAccounts && (
                <>
                  <tr className="bg-slate-50">
                    <td
                      colSpan={allYears.length + 1}
                      className="py-2 px-4 text-[11px] font-bold tracking-wide text-slate-700 uppercase"
                    >
                      Ringkasan Arus Kas Derivatif (Cash Plug Roll-Forward)
                    </td>
                  </tr>
                  <tr className="hover:bg-slate-50/70">
                    <td className="py-2 px-4 pl-7 text-slate-700">
                      Arus Kas Operasi (OCF = EAT + Depr &minus; ΔNWC)
                    </td>
                    {allYears.map((y, i) => (
                      <td
                        key={y.yearNumber}
                        className="py-2 px-3.5 text-right num whitespace-nowrap"
                      >
                        {i === 0 ? '—' : formatAccountingIdr(y.operatingCashFlow)}
                      </td>
                    ))}
                  </tr>
                  <tr className="hover:bg-slate-50/70">
                    <td className="py-2 px-4 pl-7 text-slate-700">
                      Arus Kas Investasi (ICF = &minus;CapEx &minus; ΔAset Tak Lancar Lain)
                    </td>
                    {allYears.map((y, i) => (
                      <td
                        key={y.yearNumber}
                        className="py-2 px-3.5 text-right num whitespace-nowrap"
                      >
                        {i === 0 ? '—' : formatAccountingIdr(y.investingCashFlow)}
                      </td>
                    ))}
                  </tr>
                  <tr className="hover:bg-slate-50/70">
                    <td className="py-2 px-4 pl-7 text-slate-700">
                      Arus Kas Pendanaan (FCF = &minus;Dividen + ΔUtang + Modal)
                    </td>
                    {allYears.map((y, i) => (
                      <td
                        key={y.yearNumber}
                        className="py-2 px-3.5 text-right num whitespace-nowrap"
                      >
                        {i === 0 ? '—' : formatAccountingIdr(y.financingCashFlow)}
                      </td>
                    ))}
                  </tr>
                  <tr className="bg-slate-50/80 font-semibold text-slate-900">
                    <td className="py-2 px-4">Perubahan Kas Bersih (Net Cash Change)</td>
                    {allYears.map((y, i) => (
                      <td
                        key={y.yearNumber}
                        className="py-2 px-3.5 text-right num whitespace-nowrap"
                      >
                        {i === 0 ? '—' : formatAccountingIdr(y.netCashChange)}
                      </td>
                    ))}
                  </tr>
                </>
              )}

              {/* SECTION VII: LIQUIDITY, SOLVENCY & PMK 169 */}
              <tr className="bg-slate-50">
                <td
                  colSpan={allYears.length + 1}
                  className="py-2 px-4 text-[11px] font-bold tracking-wide text-slate-700 uppercase"
                >
                  VII. Indikator Likuiditas, Solvabilitas &amp; Kepatuhan PMK 169/2015
                </td>
              </tr>
              <tr className="hover:bg-slate-50/70">
                <td className="py-2 px-4 pl-7 text-slate-700">Current Ratio (Min. Wajar 1,50x)</td>
                {allYears.map((y) => (
                  <td
                    key={y.yearNumber}
                    className={`py-2 px-3.5 text-right num font-medium whitespace-nowrap ${
                      y.currentRatio >= 1.5 ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {y.currentRatio.toFixed(2)}x
                  </td>
                ))}
              </tr>
              <tr className="hover:bg-slate-50/70">
                <td className="py-2 px-4 pl-7 text-slate-700">Quick Ratio / Cash Ratio</td>
                {allYears.map((y) => (
                  <td
                    key={y.yearNumber}
                    className="py-2 px-3.5 text-right num text-slate-600 whitespace-nowrap"
                  >
                    {y.quickRatio.toFixed(2)}x / {y.cashRatio.toFixed(2)}x
                  </td>
                ))}
              </tr>
              <tr className="hover:bg-slate-50/70">
                <td className="py-2 px-4 pl-7 font-medium text-slate-800">
                  Debt-to-Equity Ratio (DER) [Batas PMK 169: ≤ 4,00x]
                </td>
                {allYears.map((y) => (
                  <td
                    key={y.yearNumber}
                    className={`py-2 px-3.5 text-right num font-semibold whitespace-nowrap ${
                      y.isDerCompliant ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {y.debtToEquityRatio.toFixed(2)}x
                  </td>
                ))}
              </tr>
              <tr className="hover:bg-slate-50/70">
                <td className="py-2 px-4 pl-7 text-slate-700">Debt-to-Asset Ratio (DAR)</td>
                {allYears.map((y) => (
                  <td key={y.yearNumber} className="py-2 px-3.5 text-right num whitespace-nowrap">
                    {y.debtToAssetRatio.toFixed(1)}%
                  </td>
                ))}
              </tr>
              <tr className="hover:bg-slate-50/70">
                <td className="py-2 px-4 pl-7 text-slate-700">ROA / ROE (%)</td>
                {allYears.map((y) => (
                  <td
                    key={y.yearNumber}
                    className="py-2 px-3.5 text-right num text-slate-700 whitespace-nowrap"
                  >
                    {y.returnOnAssets.toFixed(1)}% / {y.returnOnEquity.toFixed(1)}%
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Collapsible Tax Audit Trail (PMK 169/2015, PMK 172/2023, SPI 330) */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div
          onClick={() => setIsAuditTrailExpanded((v) => !v)}
          className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between cursor-pointer hover:bg-slate-100/70 transition-colors"
        >
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-blue-700" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Catatan Kepatuhan Pajak &amp; Audit Trail Neraca (PMK 169/2015, PMK 172/2023 &amp;
                SPI 330)
              </h3>
              <p className="text-[11px] text-slate-500">
                Kertas kerja pengujian kepatuhan DER 4:1, kewajaran modal kerja PKKU, dan integritas
                neraca terintegrasi.
              </p>
            </div>
          </div>
          {isAuditTrailExpanded ? (
            <ChevronUp className="w-4 h-4 text-slate-500" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500" />
          )}
        </div>

        {isAuditTrailExpanded && (
          <div className="p-5 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {proFormaBalanceSheet.taxAuditTrail.checklistItems.map((item) => (
                <div
                  key={item.title}
                  className={`p-3.5 rounded-md border text-xs ${
                    item.status === 'compliant'
                      ? 'bg-emerald-50/60 border-emerald-200'
                      : item.status === 'warning'
                        ? 'bg-amber-50/70 border-amber-200'
                        : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-slate-900">{item.title}</span>
                    <span
                      className={`text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                        item.status === 'compliant'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {item.status === 'compliant' ? 'Patuh' : 'Perhatian'}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">{item.regulation}</div>
                  <div className="mt-2 flex items-baseline justify-between gap-2 border-t border-slate-200/70 pt-2">
                    <span className="font-semibold text-slate-900 num">{item.metricValue}</span>
                    <span className="text-[10px] text-slate-500">Acuan: {item.ruleThreshold}</span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1.5 leading-relaxed">
                    {item.auditNote}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-md bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="font-semibold text-slate-900">
                  1. Analisis DER Fiskal (PMK 169/PMK.010/2015)
                </div>
                <p className="text-slate-600 leading-relaxed">
                  {proFormaBalanceSheet.taxAuditTrail.pmk169DERAnalysis}
                </p>
              </div>
              <div className="p-4 rounded-md bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="font-semibold text-slate-900">
                  2. Pengujian Modal Kerja PKKU (PMK 172/2023)
                </div>
                <p className="text-slate-600 leading-relaxed">
                  {proFormaBalanceSheet.taxAuditTrail.pmk172WorkingCapitalAudit}
                </p>
              </div>
              <div className="p-4 rounded-md bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="font-semibold text-slate-900">
                  3. Integritas 3-Statement Model (SPI 330)
                </div>
                <p className="text-slate-600 leading-relaxed">
                  {proFormaBalanceSheet.taxAuditTrail.spi330ConsistencyValidation}
                </p>
              </div>
              <div className="p-4 rounded-md bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="font-semibold text-slate-900">
                  4. Kesimpulan Likuiditas &amp; Kesiapan DCF Tahap 4
                </div>
                <p className="text-slate-600 leading-relaxed">
                  {proFormaBalanceSheet.taxAuditTrail.liquiditySolvencyConclusion}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
