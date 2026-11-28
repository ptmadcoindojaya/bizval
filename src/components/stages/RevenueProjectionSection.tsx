import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import {
  Sliders,
  Copy,
  Check,
  FileSpreadsheet,
  BookOpen,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Sparkles,
  Scale,
} from 'lucide-react';
import { ValuationProject } from '../../types/valuation';
import {
  HistoricalGrowthMethod,
  RevenueDriverConfig,
  RevenueProjectionResult,
  ScenarioPresetType,
} from '../../types/projection';
import { MacroBenchmarkComparison } from '../../tools/macroKluRegistry';
import {
  buildInitialRevenueDriverConfig,
  calibrateBaseGrowthRates,
  generateAuditTrailPlainText,
  generateProjectionMarkdownTable,
  generateProjectionTSV,
  getSekiSectorOptionsForBaseYear,
} from '../../tools/revenueProjection';
import {
  calculateDamodaranIndustrySpread,
  getDamodaranBeta,
  getDamodaranIndustries,
} from '../../data/damodaranData';
import { formatIdr, formatPct } from '../../utils/formatters';

interface RevenueProjectionSectionProps {
  project: ValuationProject;
  macroBenchmark: MacroBenchmarkComparison;
  revenueProjection: RevenueProjectionResult;
  onChangeProject: (updater: (prev: ValuationProject) => ValuationProject) => void;
}

export const RevenueProjectionSection: React.FC<RevenueProjectionSectionProps> = ({
  project,
  macroBenchmark,
  revenueProjection,
  onChangeProject,
}) => {
  const drivers = revenueProjection.drivers;
  const historicalMetrics = revenueProjection.historicalMetrics;
  const isPassiveEntity = revenueProjection.isPassiveEntity;
  const macroRefYear = revenueProjection.macroReferenceYear;

  const [isDriversExpanded, setIsDriversExpanded] = useState(true);
  const [isAuditTrailExpanded, setIsAuditTrailExpanded] = useState(false);
  const [isDamodaranOpen, setIsDamodaranOpen] = useState(false);
  const [copiedType, setCopiedType] = useState<'md' | 'tsv' | 'audit' | null>(null);

  // Damodaran Basis T-1 helper state (strictly locked to <= T-1)
  const damodaranYearLocked = Math.max(2017, Math.min(2024, macroRefYear));
  const damodaranIndustries = useMemo(() => getDamodaranIndustries(), []);
  const [damodaranIndustry, setDamodaranIndustry] = useState<string>(
    macroBenchmark.damodaranSector || 'Retail (Distributors)'
  );
  const [damodaranModel, setDamodaranModel] = useState<'rating' | 'cds'>('rating');

  const damodaranSpreadInfo = useMemo(
    () => calculateDamodaranIndustrySpread(damodaranIndustry, damodaranYearLocked, damodaranModel),
    [damodaranIndustry, damodaranYearLocked, damodaranModel]
  );
  const damodaranBetaItem = useMemo(
    () => getDamodaranBeta(damodaranIndustry, damodaranYearLocked),
    [damodaranIndustry, damodaranYearLocked]
  );

  // SEKI VII.1 options strictly computed on Basis T-1 (no look-ahead past T-1)
  const sectorOptions = useMemo(
    () => getSekiSectorOptionsForBaseYear(macroRefYear),
    [macroRefYear]
  );

  const currentSector = useMemo(() => {
    return (
      sectorOptions.find((s) => s.no === drivers.selectedSectorId) ??
      sectorOptions[0]
    );
  }, [sectorOptions, drivers.selectedSectorId]);

  const activeScenarioTab = drivers.activeScenarioTab ?? 'all';

  // Single atomic commit: persists stage3.revenueDrivers AND syncs Base Case growth rates to stage3.assumptions
  const commitDrivers = (nextPartial: Partial<RevenueDriverConfig>) => {
    const merged: RevenueDriverConfig = {
      ...drivers,
      ...nextPartial,
      macroReferenceYear: macroRefYear,
    };

    const optSpread = isPassiveEntity ? 0 : merged.optimisticSpread;
    const pessSpread = isPassiveEntity ? 0 : Math.abs(merged.pessimisticSpread);
    const baseRates = isPassiveEntity
      ? [0, 0, 0, 0, 0]
      : merged.growthRatesBase.map((r) => Number(Number(r || 0).toFixed(2)));

    const finalized: RevenueDriverConfig = {
      ...merged,
      optimisticSpread: optSpread,
      pessimisticSpread: pessSpread,
      growthRatesBase: baseRates,
      growthRatesOptimistic: isPassiveEntity
        ? [0, 0, 0, 0, 0]
        : baseRates.map((r) => Number((r + optSpread).toFixed(2))),
      growthRatesPessimistic: isPassiveEntity
        ? [0, 0, 0, 0, 0]
        : baseRates.map((r) => Math.max(0.5, Number((r - pessSpread).toFixed(2)))),
    };

    onChangeProject((prev) => ({
      ...prev,
      stage3: {
        ...prev.stage3,
        revenueDrivers: finalized,
        assumptions: {
          ...prev.stage3.assumptions,
          revenueGrowthRates: [...finalized.growthRatesBase],
        },
      },
    }));
  };

  const handleRecalibrateWith = (overrides?: Partial<RevenueDriverConfig>) => {
    const nextMethod = overrides?.method ?? drivers.method;
    const nextSectorId = overrides?.selectedSectorId ?? drivers.selectedSectorId;
    const nextSectorObj =
      sectorOptions.find((s) => s.no === nextSectorId) ?? currentSector;
    const nextPremium = overrides?.industryPremiumDiscount ?? drivers.industryPremiumDiscount;
    const nextMeanRev = overrides?.meanReversion ?? drivers.meanReversion;
    const nextTerminalTarget =
      overrides?.terminalGrowthTarget ?? drivers.terminalGrowthTarget ?? 5.5;

    const calibratedRates = calibrateBaseGrowthRates({
      method: nextMethod,
      sectorNominalGrowth: nextSectorObj.nominalGrowthRef,
      industryPremiumDiscount: nextPremium,
      historicalMetrics,
      meanReversion: nextMeanRev,
      terminalGrowthTarget: nextTerminalTarget,
    });

    commitDrivers({
      ...overrides,
      method: nextMethod,
      selectedSectorId: nextSectorObj.no,
      selectedSectorName: nextSectorObj.nameId,
      sectorGrowthRate: nextSectorObj.nominalGrowthRef,
      industryPremiumDiscount: nextPremium,
      meanReversion: nextMeanRev,
      terminalGrowthTarget: nextTerminalTarget,
      growthRatesBase: calibratedRates,
    });
  };

  const handleApplyPreset = (preset: Exclude<ScenarioPresetType, 'custom'>) => {
    if (isPassiveEntity) return;
    if (preset === 'konservatif') {
      commitDrivers({
        selectedPreset: 'konservatif',
        industryPremiumDiscount: -1.5,
        optimisticSpread: 2.0,
        pessimisticSpread: 3.0,
        growthRatesBase: [5.5, 5.2, 5.0, 4.8, 4.5],
      });
    } else if (preset === 'moderat') {
      const rates = calibrateBaseGrowthRates({
        method: 'industry_blend',
        sectorNominalGrowth: currentSector.nominalGrowthRef,
        industryPremiumDiscount: 0,
        historicalMetrics,
        meanReversion: drivers.meanReversion,
        terminalGrowthTarget: drivers.terminalGrowthTarget ?? 5.5,
      });
      commitDrivers({
        selectedPreset: 'moderat',
        method: 'industry_blend',
        industryPremiumDiscount: 0,
        optimisticSpread: 2.5,
        pessimisticSpread: 2.5,
        growthRatesBase: rates,
      });
    } else {
      commitDrivers({
        selectedPreset: 'ekspansif',
        industryPremiumDiscount: 2.0,
        optimisticSpread: 3.5,
        pessimisticSpread: 2.0,
        growthRatesBase: [9.5, 9.0, 8.2, 7.5, 6.8],
      });
    }
  };

  const handleResetToStage2 = () => {
    const initial = buildInitialRevenueDriverConfig({
      historicalMetrics,
      macroBenchmark,
    });
    setDamodaranIndustry(macroBenchmark.damodaranSector || 'Retail (Distributors)');
    commitDrivers(initial);
  };

  const handleYearGrowthChange = (index: number, val: number) => {
    if (isPassiveEntity) return;
    const next = [...drivers.growthRatesBase];
    next[index] = Number.isFinite(val) ? val : 0;
    commitDrivers({
      selectedPreset: 'custom',
      growthRatesBase: next,
    });
  };

  const handleCopy = (type: 'md' | 'tsv' | 'audit') => {
    const text =
      type === 'md'
        ? generateProjectionMarkdownTable(revenueProjection)
        : type === 'tsv'
          ? generateProjectionTSV(revenueProjection)
          : generateAuditTrailPlainText(revenueProjection, project.metadata.companyName);
    navigator.clipboard.writeText(text);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2200);
  };

  // Dynamic chart scale (Miliar Rp vs Juta Rp) so both SMEs and large enterprises chart cleanly
  const { chartData, chartScaleDivisor, chartUnitLabel } = useMemo(() => {
    const allVals = [
      ...revenueProjection.historicalYears.map((h) => h.revenue),
      ...revenueProjection.projectionRows.map((r) => r.optimistic.revenue),
    ];
    const maxVal = Math.max(...allVals, 0);
    const useBillions = maxVal >= 1_000_000_000;
    const divisor = useBillions ? 1_000_000_000 : maxVal >= 1_000_000 ? 1_000_000 : 1;
    const unitLabel = useBillions ? 'Miliar Rp' : maxVal >= 1_000_000 ? 'Juta Rp' : 'Rp';

    const scale = (v: number) => Number((v / divisor).toFixed(2));
    const histSlice = revenueProjection.historicalYears.slice(-4);

    const points: Array<{
      label: string;
      year: number;
      historis?: number;
      baseCase?: number;
      optimistis?: number;
      pesimistis?: number;
    }> = histSlice.map((h, idx) => {
      const isLastHist = idx === histSlice.length - 1;
      const scaled = scale(h.revenue);
      return {
        label: String(h.year),
        year: h.year,
        historis: scaled,
        // Anchor all 3 projection lines at base year (T-1) so lines connect continuously
        ...(isLastHist
          ? {
              baseCase: scaled,
              optimistis: scaled,
              pesimistis: scaled,
            }
          : {}),
      };
    });

    for (const row of revenueProjection.projectionRows) {
      points.push({
        label: `${row.yearNumber}E`,
        year: row.yearNumber,
        baseCase: scale(row.baseCase.revenue),
        optimistis: scale(row.optimistic.revenue),
        pesimistis: scale(row.pessimistic.revenue),
      });
    }

    return {
      chartData: points,
      chartScaleDivisor: divisor,
      chartUnitLabel: unitLabel,
    };
  }, [revenueProjection]);

  const firstRow = revenueProjection.projectionRows[0];
  const lastRow = revenueProjection.projectionRows[4];

  if (project.stage1.historicalYears.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-6 text-sm text-slate-600">
        Data historis Lampiran 8A dari Tahap 1 belum tersedia. Lengkapi input Lampiran 8A (Basis T-1:{' '}
        <span className="num font-semibold text-slate-900">{macroRefYear}</span>) untuk mengaktifkan modul Proyeksi Pendapatan.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Passive / Zero-Sales Automatic Alert */}
      {isPassiveEntity && (
        <div className="bg-amber-50 border border-amber-300 rounded-lg p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs text-amber-950">
            <div className="font-semibold">
              Deteksi Otomatis: Perusahaan Pasif / Holding / Non-Operasional (Rata-rata Penjualan 3 Tahun = Rp 0)
            </div>
            <p className="leading-relaxed text-amber-900">
              Wajib Pajak tidak mencatat penjualan operasional pada periode historis hingga Basis T-1 (
              <span className="num font-semibold">{revenueProjection.baseYear}</span>). Laju pertumbuhan top-line dikunci pada{' '}
              <span className="num font-semibold">0,00% (Rp 0)</span> untuk mencegah distorsi proyeksi fiktif. Pertimbangkan bobot dominan pada{' '}
              <strong>Pendekatan Aset (Adjusted NAV)</strong> di Tahap 4.
            </p>
          </div>
        </div>
      )}

      {/* Section Header + Copy Actions */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <div className="text-xs font-medium text-blue-700 uppercase tracking-wide">
              Modul Proyeksi Pendapatan &middot; SPI 330 &amp; PMK 79/2023
            </div>
            <h2 className="text-base font-semibold text-slate-900 mt-0.5">
              Proyeksi Pendapatan Usaha 5 Tahun (Basis T-1: <span className="num">{revenueProjection.baseYear}</span> &rarr;{' '}
              <span className="num">{firstRow?.yearNumber}</span> s.d. <span className="num">{lastRow?.yearNumber}</span>)
            </h2>
            <p className="text-xs text-slate-600 mt-1 max-w-2xl">
              Penyelarasan tren penjualan historis Lampiran 8A dengan kinerja sektor PDB SEKI Tabel VII.1 (dikunci ketat pada Basis T-1:{' '}
              <span className="num font-medium text-slate-800">{macroRefYear}</span>, tanpa mengintip realisasi pasca T-1). Hasil Base Case otomatis diteruskan ke Laba Rugi &amp; Neraca Pro-Forma di bawah.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleCopy('md')}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center gap-1.5"
            >
              {copiedType === 'md' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedType === 'md' ? 'Markdown Tersalin' : 'Salin Markdown'}
            </button>
            <button
              type="button"
              onClick={() => handleCopy('tsv')}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center gap-1.5"
            >
              {copiedType === 'tsv' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <FileSpreadsheet className="w-3.5 h-3.5" />}
              {copiedType === 'tsv' ? 'Excel TSV Tersalin' : 'Salin Excel (TSV)'}
            </button>
            <button
              type="button"
              onClick={() => handleCopy('audit')}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center gap-1.5"
            >
              {copiedType === 'audit' ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <BookOpen className="w-3.5 h-3.5" />}
              {copiedType === 'audit' ? 'Audit Trail Tersalin' : 'Salin Audit Trail'}
            </button>
          </div>
        </div>

        {/* 4 KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-4">
          <div className="border border-slate-200 rounded-md p-3.5 bg-slate-50/50">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Basis Pendapatan (T-1)</span>
              <span className="num font-semibold text-slate-700">{revenueProjection.baseYear}</span>
            </div>
            <div className="text-base font-bold text-slate-900 num mt-1">
              {formatIdr(revenueProjection.baseRevenue)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              CAGR Hist. 3-Thn:{' '}
              <span className="num font-semibold text-slate-800">
                {formatPct(historicalMetrics.cagr3Yr)}
              </span>{' '}
              &middot; YoY:{' '}
              <span className="num font-medium text-slate-700">
                {formatPct(historicalMetrics.latestYoY)}
              </span>
            </div>
          </div>

          <div className="border border-slate-200 rounded-md p-3.5 bg-slate-50/50">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Proyeksi {firstRow?.label}</span>
              <span className="text-[11px] font-medium text-blue-700">Base Case</span>
            </div>
            <div className="text-base font-bold text-blue-800 num mt-1">
              {formatIdr(firstRow?.baseCase.revenue ?? 0)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              <span className="num font-semibold text-emerald-700">
                +{firstRow?.baseCase.growthPct.toFixed(2)}% YoY
              </span>{' '}
              &middot; &Delta; <span className="num">{formatIdr(firstRow?.baseCase.deltaNominal ?? 0)}</span>
            </div>
          </div>

          <div className="border border-slate-200 rounded-md p-3.5 bg-slate-50/50">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Proyeksi {lastRow?.label}</span>
              <span className="text-[11px] font-medium text-slate-600">Tahun Akhir</span>
            </div>
            <div className="text-base font-bold text-slate-900 num mt-1">
              {formatIdr(lastRow?.baseCase.revenue ?? 0)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              Akumulasi 5 Thn:{' '}
              <span className="num font-semibold text-slate-800">
                {formatIdr(revenueProjection.totalRevenue5Year.baseCase)}
              </span>
            </div>
          </div>

          <div className="border border-slate-200 rounded-md p-3.5 bg-slate-50/50">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
              <span>CAGR Proyeksi 5 Tahun</span>
              <span className="text-[11px] num text-slate-400">
                {revenueProjection.baseYear}&rarr;{lastRow?.yearNumber}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 text-center">
              <div className="p-1.5 rounded bg-white border border-slate-200">
                <div className="text-[10px] text-rose-700 font-medium">Pesimistis</div>
                <div className="text-xs font-bold text-rose-800 num">
                  {revenueProjection.cagr5Year.pessimistic.toFixed(2)}%
                </div>
              </div>
              <div className="p-1.5 rounded bg-blue-50 border border-blue-300">
                <div className="text-[10px] text-blue-700 font-semibold">Base Case</div>
                <div className="text-xs font-bold text-blue-900 num">
                  {revenueProjection.cagr5Year.baseCase.toFixed(2)}%
                </div>
              </div>
              <div className="p-1.5 rounded bg-white border border-slate-200">
                <div className="text-[10px] text-emerald-700 font-medium">Optimistis</div>
                <div className="text-xs font-bold text-emerald-800 num">
                  {revenueProjection.cagr5Year.optimistic.toFixed(2)}%
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Panel 1: Kalibrasi Penggerak Pendapatan */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <button
          type="button"
          onClick={() => setIsDriversExpanded((v) => !v)}
          className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors border-b border-slate-200"
        >
          <div className="flex items-center gap-2.5">
            <Sliders className="w-4 h-4 text-blue-700" />
            <div>
              <div className="text-sm font-semibold text-slate-900">
                1. Kalibrasi Penggerak Pendapatan (Revenue Drivers — Basis T-1: {macroRefYear})
              </div>
              <div className="text-xs text-slate-500">
                Rujukan awal dari Tahap 2 (SEKI VII.1 &amp; KLU Basis T-1) dengan keleluasaan penyesuaian manual oleh penilai
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-blue-700">
            <span>{isDriversExpanded ? 'Sembunyikan' : 'Tampilkan'}</span>
            {isDriversExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </div>
        </button>

        {isDriversExpanded && (
          <div className="p-5 space-y-5">
            {/* Stage 2 Initial Reference Banner */}
            <div className="bg-slate-50 border border-slate-200 rounded-md p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-700 space-y-0.5">
                <div className="font-semibold text-slate-900">
                  Acuan Awal Tahap 2 (Makro &amp; KLU — Basis T-1: <span className="num">{macroRefYear}</span>)
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                  <span>
                    KLU: <strong className="text-slate-900 num">{macroBenchmark.klu.code}</strong>
                  </span>
                  <span>
                    SEKI VII.1 #{macroBenchmark.sekiSectorId}:{' '}
                    <strong className="text-slate-900 num">
                      {sectorOptions.find((s) => s.no === macroBenchmark.sekiSectorId)?.nominalGrowthRef.toFixed(2) ??
                        macroBenchmark.valuationMacro.sectorGrowthPct.toFixed(2)}
                      %
                    </strong>{' '}
                    YoY ({macroRefYear})
                  </span>
                  <span>
                    Inflasi BI ({macroRefYear}):{' '}
                    <strong className="text-slate-900 num">
                      {macroBenchmark.valuationMacro.inflationPct.toFixed(2)}%
                    </strong>
                  </span>
                  <span>
                    Damodaran ({damodaranYearLocked}):{' '}
                    <strong className="text-slate-900">{macroBenchmark.damodaranSector}</strong>
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleResetToStage2}
                disabled={isPassiveEntity}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-50 rounded-md inline-flex items-center gap-1.5 shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Sinkronkan Ulang dari Tahap 2
              </button>
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                <Sparkles className="w-3.5 h-3.5 text-blue-700" />
                <span>Preset Skenario Cepat:</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'konservatif', label: 'Konservatif (4,5% – 5,5%)' },
                    { id: 'moderat', label: 'Moderat / Standar SEKI (Basis T-1)' },
                    { id: 'ekspansif', label: 'Ekspansif (6,8% – 9,5%)' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={isPassiveEntity}
                    onClick={() => handleApplyPreset(p.id)}
                    className={`px-3 py-1.5 text-xs rounded-md border transition-colors disabled:opacity-50 ${
                      drivers.selectedPreset === p.id
                        ? 'bg-blue-700 text-white border-blue-700 font-semibold'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50 font-medium'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
                {drivers.selectedPreset === 'custom' && (
                  <span className="px-2.5 py-1 text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-300 rounded-md">
                    Kustom Penilai
                  </span>
                )}
              </div>
            </div>

            {/* Primary Driver Controls Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {/* Control 1: Metode Penggerak */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  Pendekatan Penggerak Dasar
                </label>
                <select
                  value={drivers.method}
                  disabled={isPassiveEntity}
                  onChange={(e) => {
                    const nextMethod = e.target.value as HistoricalGrowthMethod;
                    handleRecalibrateWith({ method: nextMethod, selectedPreset: 'custom' });
                  }}
                  className="w-full h-9 px-2.5 text-xs border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="industry_blend">
                    Penyelarasan Historis 40% + SEKI 60% (Rekomendasi)
                  </option>
                  <option value="cagr_3yr">
                    CAGR Historis 3 Tahun Terakhir ({historicalMetrics.cagr3Yr.toFixed(2)}%)
                  </option>
                  <option value="cagr_all">
                    CAGR Historis Seluruh Tahun ({historicalMetrics.cagrAll.toFixed(2)}%)
                  </option>
                  <option value="latest_yoy">
                    Pertumbuhan YoY Tahun Dasar ({historicalMetrics.latestYoY.toFixed(2)}%)
                  </option>
                </select>
                <p className="text-[11px] text-slate-500">
                  Menggabungkan tren historis Lampiran 8A hingga T-1 dengan pertumbuhan sektor SEKI T-1.
                </p>
              </div>

              {/* Control 2: Sektor SEKI VII.1 (Basis T-1) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-medium text-slate-700">
                    Sektor PDB SEKI VII.1 (Basis {currentSector.referenceYear})
                  </label>
                  <span className="num font-semibold text-blue-700">
                    YoY: {currentSector.nominalGrowthRef >= 0 ? '+' : ''}
                    {currentSector.nominalGrowthRef.toFixed(2)}%
                  </span>
                </div>
                <select
                  value={drivers.selectedSectorId}
                  disabled={isPassiveEntity}
                  onChange={(e) => {
                    const nextId = Number(e.target.value);
                    handleRecalibrateWith({ selectedSectorId: nextId, selectedPreset: 'custom' });
                  }}
                  className="w-full h-9 px-2.5 text-xs border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {sectorOptions.map((s) => (
                    <option key={s.no} value={s.no}>
                      {s.nameId} ({s.nominalGrowthRef.toFixed(2)}% YoY {s.referenceYear})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500">
                  CAGR {currentSector.cagrSpanLabel}:{' '}
                  <span className="num font-medium text-slate-700">
                    {currentSector.cagrRef.toFixed(2)}%
                  </span>{' '}
                  (strictly &le; T-1).
                </p>
              </div>

              {/* Control 3: Premium / Diskon Industri + Rujukan Damodaran T-1 */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-medium text-slate-700">
                    Premium / (Diskon) Industri
                  </label>
                  <span
                    className={`num font-semibold ${
                      drivers.industryPremiumDiscount >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {drivers.industryPremiumDiscount > 0
                      ? `+${drivers.industryPremiumDiscount.toFixed(1)}%`
                      : `${drivers.industryPremiumDiscount.toFixed(1)}%`}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <input
                    type="range"
                    min="-4.0"
                    max="5.0"
                    step="0.5"
                    disabled={isPassiveEntity}
                    value={drivers.industryPremiumDiscount}
                    onChange={(e) =>
                      handleRecalibrateWith({
                        industryPremiumDiscount: parseFloat(e.target.value),
                        selectedPreset: 'custom',
                      })
                    }
                    className="w-full accent-blue-700 cursor-pointer"
                  />
                  <input
                    type="number"
                    step="0.1"
                    disabled={isPassiveEntity}
                    value={drivers.industryPremiumDiscount}
                    onChange={(e) =>
                      handleRecalibrateWith({
                        industryPremiumDiscount: parseFloat(e.target.value) || 0,
                        selectedPreset: 'custom',
                      })
                    }
                    className="w-20 h-9 px-2 text-xs num text-right border border-slate-300 rounded-md"
                  />
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">Penyesuaian posisi kompetitif objek</span>
                  <button
                    type="button"
                    onClick={() => setIsDamodaranOpen((v) => !v)}
                    className="font-medium text-blue-700 hover:underline inline-flex items-center gap-1"
                  >
                    <Scale className="w-3 h-3" />
                    <span>{isDamodaranOpen ? 'Tutup Damodaran' : `Kalibrasi Damodaran (${damodaranYearLocked})`}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Collapsible Damodaran Calibration Panel (Strictly Basis T-1) */}
            {isDamodaranOpen && (
              <div className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-slate-900">
                    Kalibrasi Premium/(Diskon) Berbasis Beta &amp; ERP Damodaran — Terkunci Basis T-1 (
                    <span className="num">{damodaranYearLocked}</span>)
                  </div>
                  <div className="flex items-center gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setDamodaranModel('rating')}
                      className={`px-2.5 py-1 rounded border text-[11px] font-medium ${
                        damodaranModel === 'rating'
                          ? 'bg-blue-700 text-white border-blue-700'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      ERP Sovereign Rating
                    </button>
                    <button
                      type="button"
                      onClick={() => setDamodaranModel('cds')}
                      className={`px-2.5 py-1 rounded border text-[11px] font-medium ${
                        damodaranModel === 'cds'
                          ? 'bg-blue-700 text-white border-blue-700'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      ERP CDS Spread
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                  <div className="md:col-span-5">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Industri Damodaran (Tahun {damodaranYearLocked})
                    </label>
                    <select
                      value={damodaranIndustry}
                      onChange={(e) => setDamodaranIndustry(e.target.value)}
                      className="w-full h-9 px-2.5 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      {damodaranIndustries.map((ind) => (
                        <option key={ind} value={ind}>
                          {ind}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-2 bg-white border border-slate-200 rounded-md px-3 py-1.5">
                    <div className="text-[10px] text-slate-500">Unlevered &beta;</div>
                    <div className="text-xs font-bold text-slate-900 num">
                      {damodaranSpreadInfo.unleveredBeta.toFixed(2)}
                    </div>
                  </div>
                  <div className="md:col-span-2 bg-white border border-slate-200 rounded-md px-3 py-1.5">
                    <div className="text-[10px] text-slate-500">ERP ID ({damodaranYearLocked})</div>
                    <div className="text-xs font-bold text-slate-900 num">
                      {damodaranSpreadInfo.erp.toFixed(2)}%
                    </div>
                  </div>
                  <div className="md:col-span-3 flex items-center justify-between gap-2 bg-white border border-blue-200 rounded-md px-3 py-1.5">
                    <div>
                      <div className="text-[10px] text-blue-700 font-medium">Rekomendasi Spread</div>
                      <div className="text-xs font-bold text-blue-900 num">
                        {damodaranSpreadInfo.recommendedSpread > 0 ? '+' : ''}
                        {damodaranSpreadInfo.recommendedSpread.toFixed(1)}%
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isPassiveEntity}
                      onClick={() =>
                        handleRecalibrateWith({
                          industryPremiumDiscount: damodaranSpreadInfo.recommendedSpread,
                          selectedPreset: 'custom',
                        })
                      }
                      className="px-2.5 py-1 text-[11px] font-semibold bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50 rounded"
                    >
                      Terapkan
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-slate-600">
                  {damodaranSpreadInfo.description}
                  {damodaranBetaItem && (
                    <>
                      {' '}
                      (Sampel <span className="num">{damodaranBetaItem.firms}</span> emiten, D/E industri{' '}
                      <span className="num">{damodaranBetaItem.deRatio.toFixed(1)}%</span>).
                    </>
                  )}
                </p>
              </div>
            )}

            {/* Secondary Parameters: Inflation, Spreads, Mean Reversion */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-4 pt-4 border-t border-slate-200">
              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  Inflasi BI Acuan (%)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={drivers.inflationRate}
                  onChange={(e) =>
                    commitDrivers({ inflationRate: parseFloat(e.target.value) || 0 })
                  }
                  className="w-full h-9 px-2.5 text-sm num border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  Spread Optimistis (+%)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  disabled={isPassiveEntity}
                  value={drivers.optimisticSpread}
                  onChange={(e) =>
                    commitDrivers({
                      optimisticSpread: Math.max(0, parseFloat(e.target.value) || 0),
                      selectedPreset: 'custom',
                    })
                  }
                  className="w-full h-9 px-2.5 text-sm num border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  Spread Pesimistis (-%)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  disabled={isPassiveEntity}
                  value={drivers.pessimisticSpread}
                  onChange={(e) =>
                    commitDrivers({
                      pessimisticSpread: Math.max(0, parseFloat(e.target.value) || 0),
                      selectedPreset: 'custom',
                    })
                  }
                  className="w-full h-9 px-2.5 text-sm num border border-slate-300 rounded-md"
                />
              </div>
              <div className="flex flex-col justify-end">
                <label className="flex items-center gap-2 h-9 px-2.5 border border-slate-300 rounded-md bg-slate-50 cursor-pointer text-xs text-slate-800">
                  <input
                    type="checkbox"
                    disabled={isPassiveEntity}
                    checked={drivers.meanReversion}
                    onChange={(e) =>
                      handleRecalibrateWith({
                        meanReversion: e.target.checked,
                        selectedPreset: 'custom',
                      })
                    }
                    className="rounded border-slate-300 accent-blue-700"
                  />
                  <span>Mean Reversion</span>
                </label>
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  Target Konvergensi (%)
                </label>
                <input
                  type="number"
                  step="0.25"
                  disabled={isPassiveEntity || !drivers.meanReversion}
                  value={drivers.terminalGrowthTarget ?? 5.5}
                  onChange={(e) =>
                    handleRecalibrateWith({
                      terminalGrowthTarget: parseFloat(e.target.value) || 5.0,
                      selectedPreset: 'custom',
                    })
                  }
                  className="w-full h-9 px-2.5 text-sm num border border-slate-300 rounded-md disabled:bg-slate-100 disabled:text-slate-400"
                />
              </div>
            </div>

            {/* Editable 5-Year Base Case Growth Trajectory */}
            <div className="pt-4 border-t border-slate-200 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-slate-900">
                    Lintasan Pertumbuhan Pendapatan Tahunan — Base Case (% YoY)
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Penilai dapat mengedit langsung tiap tahun proyeksi; perubahan otomatis menyinkronkan Laba Rugi &amp; Neraca Pro-Forma.
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isPassiveEntity}
                  onClick={() => handleRecalibrateWith()}
                  className="px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 disabled:opacity-50 rounded-md inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Rekalibrasi Otomatis
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {revenueProjection.projectionRows.map((row, idx) => (
                  <div key={row.yearNumber} className="border border-slate-200 rounded-md p-2.5 bg-slate-50/40">
                    <label className="block text-[11px] font-medium text-slate-700 mb-1 num">
                      {row.label}
                    </label>
                    <input
                      type="number"
                      step="0.25"
                      disabled={isPassiveEntity}
                      value={drivers.growthRatesBase[idx] ?? 0}
                      onChange={(e) => handleYearGrowthChange(idx, parseFloat(e.target.value))}
                      className="w-full h-8 px-2 text-sm num font-semibold border border-slate-300 rounded bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1.5 num">
                      <span className="text-rose-700">P: {row.pessimistic.growthPct.toFixed(1)}%</span>
                      <span className="text-emerald-700">O: {row.optimistic.growthPct.toFixed(1)}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Panel 2: Grafik Lintasan Proyeksi Pendapatan (3 Skenario) */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              2. Grafik Lintasan Proyeksi Pendapatan ({chartUnitLabel})
            </h3>
            <p className="text-xs text-slate-500">
              Transisi dari realisasi historis Lampiran 8A (hingga Basis T-1: <span className="num">{revenueProjection.baseYear}</span>) menuju 3 skenario rentang kewajaran 5 tahun
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md text-xs">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'base', label: 'Base Case' },
                { id: 'optimistic', label: 'Optimistis' },
                { id: 'pessimistic', label: 'Pesimistis' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => commitDrivers({ activeScenarioTab: tab.id })}
                className={`px-2.5 py-1 rounded font-medium transition-colors ${
                  activeScenarioTab === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 8, right: 16, left: 4, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
              <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
              <Tooltip
                formatter={(value, name) => [
                  formatIdr(Number(value || 0) * chartScaleDivisor),
                  String(name ?? ''),
                ]}
                contentStyle={{
                  backgroundColor: '#ffffff',
                  borderColor: '#cbd5e1',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <ReferenceLine
                x={String(revenueProjection.baseYear)}
                stroke="#94a3b8"
                strokeDasharray="4 4"
                label={{ value: 'Basis T-1', position: 'top', fontSize: 10, fill: '#64748b' }}
              />
              <Line
                type="monotone"
                dataKey="historis"
                name="Historis (8A)"
                stroke="#334155"
                strokeWidth={2.5}
                dot={{ r: 3.5 }}
                connectNulls={false}
              />
              {(activeScenarioTab === 'all' || activeScenarioTab === 'optimistic') && (
                <Line
                  type="monotone"
                  dataKey="optimistis"
                  name="Optimistis (Upside)"
                  stroke="#059669"
                  strokeWidth={2}
                  strokeDasharray="5 3"
                  dot={{ r: 3 }}
                />
              )}
              {(activeScenarioTab === 'all' || activeScenarioTab === 'base') && (
                <Line
                  type="monotone"
                  dataKey="baseCase"
                  name="Base Case (Utama)"
                  stroke="#1d4ed8"
                  strokeWidth={2.75}
                  dot={{ r: 4 }}
                />
              )}
              {(activeScenarioTab === 'all' || activeScenarioTab === 'pessimistic') && (
                <Line
                  type="monotone"
                  dataKey="pesimistis"
                  name="Pesimistis (Downside)"
                  stroke="#e11d48"
                  strokeWidth={2}
                  strokeDasharray="5 3"
                  dot={{ r: 3 }}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Panel 3: Tabel Matriks Proyeksi Pendapatan 5 Tahun (3 Skenario) */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              3. Matriks Proyeksi Pendapatan 5 Tahun (3 Skenario Arm&apos;s Length Range)
            </h3>
            <p className="text-xs text-slate-500">
              Sektor acuan: {drivers.selectedSectorName} (SEKI VII.1 Basis {macroRefYear})
            </p>
          </div>
          <span className="text-xs text-slate-500">
            Nilai dalam <strong className="text-slate-700">Rupiah (Rp)</strong>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <th className="py-2.5 px-4 font-medium min-w-[210px]">Skenario &amp; Indikator</th>
                <th className="py-2.5 px-3 text-right font-medium num whitespace-nowrap">
                  Basis ({revenueProjection.baseYear})
                </th>
                {revenueProjection.projectionRows.map((r) => (
                  <th
                    key={r.yearNumber}
                    className="py-2.5 px-3 text-right font-medium num whitespace-nowrap"
                  >
                    {r.label}
                  </th>
                ))}
                <th className="py-2.5 px-4 text-right font-semibold text-slate-700 whitespace-nowrap">
                  5-Yr CAGR
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {/* Base Case */}
              <tr className="bg-blue-50/50 text-blue-950 font-medium">
                <td className="py-2 px-4">Pertumbuhan YoY (%) &mdash; Base Case</td>
                <td className="py-2 px-3 text-right num text-slate-400">&mdash;</td>
                {revenueProjection.projectionRows.map((r) => (
                  <td key={r.yearNumber} className="py-2 px-3 text-right num">
                    {formatPct(r.baseCase.growthPct)}
                  </td>
                ))}
                <td className="py-2 px-4 text-right num font-bold text-blue-800">
                  {formatPct(revenueProjection.cagr5Year.baseCase)}
                </td>
              </tr>
              <tr className="bg-blue-50/80 text-slate-900 font-semibold">
                <td className="py-2.5 px-4">Pendapatan Usaha &mdash; Base Case (Rp)</td>
                <td className="py-2.5 px-3 text-right num">
                  {formatIdr(revenueProjection.baseRevenue)}
                </td>
                {revenueProjection.projectionRows.map((r) => (
                  <td key={r.yearNumber} className="py-2.5 px-3 text-right num">
                    {formatIdr(r.baseCase.revenue)}
                  </td>
                ))}
                <td className="py-2.5 px-4 text-right num text-slate-500 font-normal">&mdash;</td>
              </tr>
              <tr className="hover:bg-slate-50/70 text-slate-600">
                <td className="py-2 px-4 pl-6">Kenaikan Nominal (&Delta; Rp) &mdash; Base Case</td>
                <td className="py-2 px-3 text-right num text-slate-400">&mdash;</td>
                {revenueProjection.projectionRows.map((r) => (
                  <td key={r.yearNumber} className="py-2 px-3 text-right num">
                    {formatIdr(r.baseCase.deltaNominal)}
                  </td>
                ))}
                <td className="py-2 px-4 text-right num text-slate-400">&mdash;</td>
              </tr>

              {/* Optimistic */}
              <tr className="hover:bg-slate-50/70 text-emerald-900">
                <td className="py-2 px-4 font-medium">Pertumbuhan YoY (%) &mdash; Optimistis</td>
                <td className="py-2 px-3 text-right num text-slate-400">&mdash;</td>
                {revenueProjection.projectionRows.map((r) => (
                  <td key={r.yearNumber} className="py-2 px-3 text-right num">
                    {formatPct(r.optimistic.growthPct)}
                  </td>
                ))}
                <td className="py-2 px-4 text-right num font-semibold text-emerald-700">
                  {formatPct(revenueProjection.cagr5Year.optimistic)}
                </td>
              </tr>
              <tr className="hover:bg-slate-50/70">
                <td className="py-2 px-4 font-medium text-slate-800">
                  Pendapatan Usaha &mdash; Optimistis (Rp)
                </td>
                <td className="py-2 px-3 text-right num">
                  {formatIdr(revenueProjection.baseRevenue)}
                </td>
                {revenueProjection.projectionRows.map((r) => (
                  <td key={r.yearNumber} className="py-2 px-3 text-right num">
                    {formatIdr(r.optimistic.revenue)}
                  </td>
                ))}
                <td className="py-2 px-4 text-right num text-slate-400">&mdash;</td>
              </tr>

              {/* Pessimistic */}
              <tr className="hover:bg-slate-50/70 text-rose-900">
                <td className="py-2 px-4 font-medium">Pertumbuhan YoY (%) &mdash; Pesimistis</td>
                <td className="py-2 px-3 text-right num text-slate-400">&mdash;</td>
                {revenueProjection.projectionRows.map((r) => (
                  <td key={r.yearNumber} className="py-2 px-3 text-right num">
                    {formatPct(r.pessimistic.growthPct)}
                  </td>
                ))}
                <td className="py-2 px-4 text-right num font-semibold text-rose-700">
                  {formatPct(revenueProjection.cagr5Year.pessimistic)}
                </td>
              </tr>
              <tr className="hover:bg-slate-50/70">
                <td className="py-2 px-4 font-medium text-slate-800">
                  Pendapatan Usaha &mdash; Pesimistis (Rp)
                </td>
                <td className="py-2 px-3 text-right num">
                  {formatIdr(revenueProjection.baseRevenue)}
                </td>
                {revenueProjection.projectionRows.map((r) => (
                  <td key={r.yearNumber} className="py-2 px-3 text-right num">
                    {formatIdr(r.pessimistic.revenue)}
                  </td>
                ))}
                <td className="py-2 px-4 text-right num text-slate-400">&mdash;</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Panel 4: Catatan Dasar Argumentasi & Defensibilitas Pajak (Tax Audit Trail) */}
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
                4. Catatan Dasar Argumentasi &amp; Defensibilitas Pajak (Tax Audit Trail)
              </div>
              <div className="text-xs text-slate-500">
                Dokumentasi kertas kerja otomatis mengacu pada SPI 330, PMK 79/2023, dan PMK 172/2023 (Basis T-1: {macroRefYear})
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-blue-700">
            <span>{isAuditTrailExpanded ? 'Sembunyikan' : 'Baca Kertas Kerja'}</span>
            {isAuditTrailExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </div>
        </button>

        {isAuditTrailExpanded && (
          <div className="px-5 pb-5 pt-3 border-t border-slate-200 space-y-4 text-xs text-slate-700 leading-relaxed">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md">
                <div className="font-semibold text-slate-900 mb-1.5">Standar Penilaian</div>
                <ul className="list-disc pl-4 space-y-1">
                  {revenueProjection.taxAuditTrail.dasarHukum.standarPenilaian.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md">
                <div className="font-semibold text-slate-900 mb-1.5">Regulasi Perpajakan</div>
                <ul className="list-disc pl-4 space-y-1">
                  {revenueProjection.taxAuditTrail.dasarHukum.regulasiPajak.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <div className="font-semibold text-slate-900 mb-1">Ringkasan Eksekutif</div>
                <p>{revenueProjection.taxAuditTrail.ringkasanEksekutif}</p>
              </div>
              <div>
                <div className="font-semibold text-slate-900 mb-1">Justifikasi Teknis Penggerak Utama</div>
                <p className="whitespace-pre-line">{revenueProjection.taxAuditTrail.justifikasiTeknisPenggerak}</p>
              </div>
              <div>
                <div className="font-semibold text-slate-900 mb-1">Analisis Kapasitas Operasional</div>
                <p className="whitespace-pre-line">{revenueProjection.taxAuditTrail.analisisKapasitasOperasional}</p>
              </div>
              <div>
                <div className="font-semibold text-slate-900 mb-1">Korelasi Makroekonomi &amp; Sektor</div>
                <p>{revenueProjection.taxAuditTrail.korelasiMakroekonomiDanSektor}</p>
              </div>
              <div>
                <div className="font-semibold text-slate-900 mb-1">Analisis Rentang Kewajaran (Arm&apos;s Length Range)</div>
                <p className="whitespace-pre-line">{revenueProjection.taxAuditTrail.analisisRentangKewajaran}</p>
              </div>
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-md text-emerald-950">
                <div className="font-semibold mb-1">Kesimpulan Defensibilitas</div>
                <p>{revenueProjection.taxAuditTrail.kesimpulanDefensibilitas}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
