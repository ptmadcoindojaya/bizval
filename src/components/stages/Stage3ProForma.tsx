import React, { useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  Sliders,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Info,
  ArrowRight,
  TrendingUp,
  FileSpreadsheet,
  Scale,
} from 'lucide-react';
import { ComputedNeracaYear } from '../../types/financial';
import { ProjectionAssumptions, ValuationProject } from '../../types/valuation';
import { RevenueProjectionResult } from '../../types/projection';
import { ProFormaIncomeStatementResult } from '../../types/proformaIncome';
import { ProformaBalanceSheetResult } from '../../types/proformaBalanceSheet';
import { MacroBenchmarkComparison } from '../../tools/macroKluRegistry';
import { ProFormaOutput } from '../../tools/proFormaEngine';
import {
  Stage2CostOfCapitalResult,
  getDefaultCostOfCapitalConfig,
} from '../../tools/costOfCapitalEngine';
import { formatIdr, formatPct } from '../../utils/formatters';
import { RevenueProjectionSection } from './RevenueProjectionSection';
import { ProFormaIncomeSection } from './ProFormaIncomeSection';
import { ProFormaBalanceSheetSection } from './ProFormaBalanceSheetSection';

interface Stage3ProFormaProps {
  project: ValuationProject;
  computedNeracaYears: ComputedNeracaYear[];
  macroBenchmark: MacroBenchmarkComparison;
  revenueProjection: RevenueProjectionResult;
  proFormaIncome: ProFormaIncomeStatementResult;
  proFormaBalanceSheet: ProformaBalanceSheetResult;
  proForma: ProFormaOutput;
  effectiveAssumptions: ProjectionAssumptions;
  costOfCapital: Stage2CostOfCapitalResult;
  onChangeProject: (updater: (prev: ValuationProject) => ValuationProject) => void;
  onAutoCalibrateAssumptions: () => void;
}

type Stage3SubTab = 'revenue' | 'income' | 'balance_fcff';

export const Stage3ProForma: React.FC<Stage3ProFormaProps> = ({
  project,
  computedNeracaYears,
  macroBenchmark,
  revenueProjection,
  proFormaIncome,
  proFormaBalanceSheet,
  proForma,
  effectiveAssumptions,
  costOfCapital,
  onChangeProject,
  onAutoCalibrateAssumptions,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<Stage3SubTab>('balance_fcff');
  const a = effectiveAssumptions;
  const valuationYear = project.metadata.valuationYear;

  const getRelativeYearTag = (yr: number) => {
    const diff = yr - valuationYear;
    if (diff === 0) return 'Tahun T';
    return diff > 0 ? `T+${diff}` : `T${diff}`;
  };

  const updateAssumption = <K extends keyof ProjectionAssumptions>(
    key: K,
    value: ProjectionAssumptions[K]
  ) => {
    onChangeProject((prev) => {
      const baseCfg = {
        ...getDefaultCostOfCapitalConfig(
          prev.stage4.inputs.sizePremiumPct,
          prev.stage4.inputs.specificCompanyRiskPct
        ),
        ...(prev.stage2.costOfCapitalConfig ?? {}),
      };
      const syncedStage2 =
        baseCfg.autoSyncToStages3And4 && key === 'effectiveTaxRatePct'
          ? {
              ...prev.stage2,
              costOfCapitalConfig: {
                ...baseCfg,
                corporateTaxRatePct: Number(value),
              },
            }
          : baseCfg.autoSyncToStages3And4 && key === 'interestRateOnDebtPct'
            ? {
                ...prev.stage2,
                costOfCapitalConfig: {
                  ...baseCfg,
                  kdSource: 'manual' as const,
                  kdPreTaxOverridePct: Number(value),
                },
              }
            : prev.stage2;

      return {
        ...prev,
        stage2: syncedStage2,
        stage3: {
          ...prev.stage3,
          assumptions: {
            ...prev.stage3.assumptions,
            [key]: value,
          },
        },
      };
    });
  };

  const chartData = proForma.rows.map((r) => ({
    year: String(r.year),
    pendapatanM: Number((r.pendapatan / 1_000_000_000).toFixed(2)),
    ebitdaM: Number((r.ebitda / 1_000_000_000).toFixed(2)),
    fcffM: Number((r.fcff / 1_000_000_000).toFixed(2)),
    labaBersihM: Number((r.labaBersih / 1_000_000_000).toFixed(2)),
  }));

  const bsAllYears = [
    proFormaBalanceSheet.baseCase.baseYearData,
    ...proFormaBalanceSheet.baseCase.years,
  ];
  const bsBalancedCount = bsAllYears.filter((y) => y.neracaSeimbang).length;
  const bsAllBalanced = bsBalancedCount === bsAllYears.length;

  return (
    <div className="space-y-6">
      {/* Stage 3 Top Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-slate-500">
            Tahap 3 dari 6 &middot; Basis T-1 (<span className="num">{proForma.baseYear}</span>) &rarr;
            Proyeksi <span className="num">{proForma.baseYear + 1}</span> (
            {getRelativeYearTag(proForma.baseYear + 1)}) s.d.{' '}
            <span className="num">{proForma.baseYear + 5}</span> (
            {getRelativeYearTag(proForma.baseYear + 5)})
          </div>
          <h1 className="text-xl font-semibold text-slate-900 mt-1">
            Proyeksi Pendapatan, Laba Rugi &amp; Neraca Pro-Forma
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-3xl">
            Alur proyeksi 5 tahun terintegrasi dari basis realisasi SPT T-1 (
            <span className="num font-medium text-slate-800">{proForma.baseYear}</span>) menuju Tahun
            Penilaian T (<span className="num font-medium text-slate-800">{valuationYear}</span>) dan 4
            tahun berikutnya.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onAutoCalibrateAssumptions}
            disabled={project.stage1.historicalYears.length === 0}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Kalibrasi dari Historis &amp; KLU
          </button>
        </div>
      </div>

      {/* Sub-Modul Navigation Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => setActiveSubTab('revenue')}
          className={`p-3.5 rounded-lg border text-left transition-colors ${
            activeSubTab === 'revenue'
              ? 'bg-blue-50/70 border-blue-600 ring-1 ring-blue-600'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
            <span className="inline-flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-blue-700" />
              1. Proyeksi Pendapatan
            </span>
            <span className="num text-blue-700">
              CAGR {revenueProjection.cagr5Year.baseCase.toFixed(2)}%
            </span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            SEKI VII.1 Basis {revenueProjection.macroReferenceYear} &middot; 3 Skenario
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('income')}
          className={`p-3.5 rounded-lg border text-left transition-colors ${
            activeSubTab === 'income'
              ? 'bg-blue-50/70 border-blue-600 ring-1 ring-blue-600'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
            <span className="inline-flex items-center gap-1.5">
              <FileSpreadsheet className="w-4 h-4 text-blue-700" />
              2. Proyeksi Laba Rugi
            </span>
            <span className="num text-emerald-700">
              Net {proFormaIncome.baseCase.avgNetMargin.toFixed(1)}%
            </span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            GPM {proFormaIncome.baseCase.avgGrossMargin.toFixed(1)}% &middot; EBIT{' '}
            {proFormaIncome.baseCase.avgEbitMargin.toFixed(1)}% &middot; PPh{' '}
            {proFormaIncome.driversConfig.corporateTaxRate}%
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('balance_fcff')}
          className={`p-3.5 rounded-lg border text-left transition-colors ${
            activeSubTab === 'balance_fcff'
              ? 'bg-blue-50/70 border-blue-600 ring-1 ring-blue-600'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
            <span className="inline-flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-blue-700" />
              3. Proyeksi Neraca &amp; FCFF
            </span>
            <span
              className={`text-[11px] font-semibold num ${
                bsAllBalanced ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {bsAllBalanced
                ? `Seimbang ${bsBalancedCount}/${bsAllYears.length}`
                : `Cek ${bsBalancedCount}/${bsAllYears.length}`}
            </span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1 num">
            CCC {proFormaBalanceSheet.baseCase.avgCCC} hr &middot; DER Maks.{' '}
            {proFormaBalanceSheet.baseCase.maxDER.toFixed(2)}x &middot; Input DCF Tahap 4
          </div>
        </button>
      </div>

      {/* SUB-TAB 1: PROYEKSI PENDAPATAN */}
      {activeSubTab === 'revenue' && (
        <div className="space-y-4">
          <RevenueProjectionSection
            project={project}
            macroBenchmark={macroBenchmark}
            revenueProjection={revenueProjection}
            onChangeProject={onChangeProject}
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setActiveSubTab('income')}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md inline-flex items-center gap-1.5"
            >
              <span>Lanjut ke Proyeksi Laba Rugi Pro-Forma</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: PROYEKSI LABA RUGI PRO-FORMA */}
      {activeSubTab === 'income' && (
        <div className="space-y-4">
          <ProFormaIncomeSection
            project={project}
            computedNeracaYears={computedNeracaYears}
            macroBenchmark={macroBenchmark}
            costOfCapital={costOfCapital}
            revenueProjection={revenueProjection}
            proFormaIncome={proFormaIncome}
            onChangeProject={onChangeProject}
          />
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveSubTab('revenue')}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
            >
              &larr; Kembali ke Proyeksi Pendapatan
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('balance_fcff')}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md inline-flex items-center gap-1.5"
            >
              <span>Lanjut ke Proyeksi Neraca &amp; FCFF</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: PROYEKSI NERACA PRO-FORMA & JEMBATAN FCFF */}
      {activeSubTab === 'balance_fcff' && (
        <div className="space-y-6">
          {project.stage1.historicalYears.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-600">
              Data dasar historis dari Tahap 1 belum tersedia. Selesaikan parsing Lampiran 8A terlebih
              dahulu.
            </div>
          ) : (
            <>
              {/* Complete Pro-Forma Balance Sheet Module */}
              <ProFormaBalanceSheetSection
                project={project}
                computedNeracaYears={computedNeracaYears}
                macroBenchmark={macroBenchmark}
                proFormaIncome={proFormaIncome}
                proFormaBalanceSheet={proFormaBalanceSheet}
                onChangeProject={onChangeProject}
              />

              {/* Jembatan FCFF & Terminal Growth (Terhubung Langsung ke Valuasi DCF Tahap 4) */}
              <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-blue-700" />
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        Jembatan Arus Kas Bebas (FCFF) &amp; Terminal Growth untuk Valuasi Tahap 4
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Otomatis menarik EBIT, Penyusutan, CapEx, dan ΔNWC dari Base Case Laba Rugi
                        &amp; Neraca Pro-Forma.
                      </p>
                    </div>
                  </div>
                  <div className="text-xs text-slate-600 num">
                    WACC Tahap 2:{' '}
                    <span className="font-semibold text-blue-700">
                      {costOfCapital.waccPct.toFixed(2)}%
                    </span>{' '}
                    &middot; Tarif PPh:{' '}
                    <span className="font-semibold text-slate-900">
                      {a.effectiveTaxRatePct.toFixed(1)}%
                    </span>
                  </div>
                </div>

                {/* Synced Slider for Terminal Growth Rate */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-200">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-medium text-slate-700">
                        Pertumbuhan Terminal Jangka Panjang (Terminal Growth g)
                      </label>
                      <div className="flex items-center gap-1 shrink-0">
                        <input
                          type="number"
                          step="0.25"
                          min="0"
                          max="10"
                          value={a.terminalGrowthRatePct}
                          onChange={(e) => {
                            const parsed = parseFloat(e.target.value);
                            updateAssumption(
                              'terminalGrowthRatePct',
                              Number.isFinite(parsed) ? parsed : 0
                            );
                          }}
                          className="w-20 h-7 px-2 text-xs num font-semibold text-right border border-slate-300 rounded bg-white"
                        />
                        <span className="text-[11px] text-slate-500">%</span>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={8}
                      step={0.25}
                      value={Math.min(8, Math.max(0, a.terminalGrowthRatePct))}
                      onChange={(e) =>
                        updateAssumption('terminalGrowthRatePct', parseFloat(e.target.value))
                      }
                      className="w-full h-1.5 accent-blue-700 cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-slate-500">
                      <span>Acuan PDB Jangka Panjang Indonesia: 3,5%–5,0%</span>
                      <span className="num">
                        PDB Sektor SEKI Basis {macroBenchmark.macroReferenceYear}:{' '}
                        {macroBenchmark.valuationMacro.sectorGrowthPct.toFixed(2)}%
                      </span>
                    </div>
                  </div>

                  <div className="p-3 rounded-md bg-slate-50 border border-slate-200 text-xs flex flex-col justify-center space-y-1">
                    <div className="font-semibold text-slate-800">
                      Ringkasan Konsolidasi Base Case (Siap ke Tahap 4 DCF)
                    </div>
                    <div className="text-[11px] text-slate-600 num">
                      CAGR Pendapatan:{' '}
                      <span className="font-semibold text-slate-900">
                        {formatPct(proForma.projectedRevenueCagrPct)}
                      </span>{' '}
                      &middot; Avg Margin EBITDA:{' '}
                      <span className="font-semibold text-slate-900">
                        {formatPct(proForma.avgProjectedEbitdaMarginPct)}
                      </span>{' '}
                      &middot; Total FCFF 5-Thn:{' '}
                      <span className="font-semibold text-emerald-700 whitespace-nowrap">
                        {formatIdr(proForma.rows.reduce((s, r) => s + r.fcff, 0))}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Chart & Consistency Checks */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        Proyeksi Pendapatan, EBITDA &amp; FCFF (Miliar Rp)
                      </h3>
                      <p className="text-xs text-slate-500">
                        CAGR Pendapatan:{' '}
                        <span className="num font-medium text-slate-900">
                          {formatPct(proForma.projectedRevenueCagrPct)}
                        </span>{' '}
                        &middot; Rata-rata Margin EBITDA:{' '}
                        <span className="num font-medium text-slate-900">
                          {formatPct(proForma.avgProjectedEbitdaMarginPct)}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart
                        data={chartData}
                        margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="year" tick={{ fontSize: 12, fill: '#475569' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#ffffff',
                            borderColor: '#cbd5e1',
                            fontSize: '12px',
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                        <Bar
                          dataKey="pendapatanM"
                          name="Pendapatan (M)"
                          fill="#1d4ed8"
                          radius={[3, 3, 0, 0]}
                        />
                        <Bar
                          dataKey="ebitdaM"
                          name="EBITDA (M)"
                          fill="#475569"
                          radius={[3, 3, 0, 0]}
                        />
                        <Line
                          type="monotone"
                          dataKey="fcffM"
                          name="FCFF (M)"
                          stroke="#0f766e"
                          strokeWidth={2.5}
                          dot={{ r: 4 }}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
                  <h3 className="text-sm font-semibold text-slate-900 mb-1">
                    Validasi Konsistensi Pro-Forma &amp; FCFF
                  </h3>
                  <p className="text-xs text-slate-500 mb-4">
                    Pemeriksaan keseimbangan neraca, kepatuhan DER PMK 169, CapEx, dan terminal
                    growth
                  </p>

                  <div className="space-y-2.5 flex-1 overflow-y-auto max-h-64 pr-1">
                    {proForma.validationChecks.map((chk) => (
                      <div
                        key={chk.id}
                        className={`p-3 rounded-md border text-xs ${
                          chk.severity === 'critical'
                            ? 'bg-red-50 border-red-200 text-red-900'
                            : chk.severity === 'warning'
                              ? 'bg-amber-50 border-amber-200 text-amber-900'
                              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        }`}
                      >
                        <div className="font-semibold flex items-center gap-1.5">
                          {chk.severity === 'critical' ? (
                            <AlertTriangle className="w-3.5 h-3.5 text-red-700 shrink-0" />
                          ) : chk.severity === 'warning' ? (
                            <Info className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          )}
                          <span>{chk.title}</span>
                        </div>
                        <p className="mt-1 leading-relaxed opacity-90">{chk.message}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Compact FCFF Table Ready for Stage 4 DCF */}
              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wide">
                    Ringkasan Arus Kas Bebas (FCFF) — Input Langsung Valuasi DCF Tahap 4
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    FCFF = EBIT(1 &minus; t) + Penyusutan &minus; CapEx &minus; ΔNWC
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                        <th className="py-2.5 px-4 font-medium">Komponen FCFF (Rp)</th>
                        {proForma.rows.map((r) => (
                          <th
                            key={r.year}
                            className="py-2.5 px-4 text-right font-medium num whitespace-nowrap"
                          >
                            {r.year}E{' '}
                            <span className="text-slate-400 font-normal">
                              ({getRelativeYearTag(r.year)})
                            </span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {[
                        {
                          label: 'Pendapatan Usaha',
                          fn: (r: (typeof proForma.rows)[0]) => r.pendapatan,
                          bold: true,
                        },
                        {
                          label: 'EBIT (Laba Usaha)',
                          fn: (r: (typeof proForma.rows)[0]) => r.ebit,
                        },
                        {
                          label: 'NOPAT = EBIT × (1 − Tarif PPh)',
                          fn: (r: (typeof proForma.rows)[0]) =>
                            r.ebit * (1 - a.effectiveTaxRatePct / 100),
                        },
                        {
                          label: '(+) Penyusutan & Amortisasi',
                          fn: (r: (typeof proForma.rows)[0]) => r.penyusutan,
                        },
                        {
                          label: '(−) Belanja Modal (CapEx)',
                          fn: (r: (typeof proForma.rows)[0]) => -r.capex,
                        },
                        {
                          label: '(−) Perubahan Modal Kerja (ΔNWC)',
                          fn: (r: (typeof proForma.rows)[0]) => -r.deltaNwc,
                        },
                        {
                          label: 'Free Cash Flow to Firm (FCFF)',
                          fn: (r: (typeof proForma.rows)[0]) => r.fcff,
                          highlight: true,
                        },
                      ].map((rowDef) => (
                        <tr
                          key={rowDef.label}
                          className={
                            rowDef.highlight
                              ? 'bg-blue-50/70 font-semibold text-blue-950'
                              : rowDef.bold
                                ? 'bg-slate-50 font-semibold text-slate-900'
                                : 'hover:bg-slate-50/70'
                          }
                        >
                          <td className="py-2 px-4">{rowDef.label}</td>
                          {proForma.rows.map((r) => (
                            <td key={r.year} className="py-2 px-4 text-right num whitespace-nowrap">
                              {formatIdr(rowDef.fn(r))}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          <div className="flex justify-start">
            <button
              type="button"
              onClick={() => setActiveSubTab('income')}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md"
            >
              &larr; Kembali ke Proyeksi Laba Rugi
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

