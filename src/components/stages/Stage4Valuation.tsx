import React, { useState } from 'react';
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  Scale,
} from 'lucide-react';
import {
  ValuationInputs,
  ValuationProject,
  ValuationResult,
} from '../../types/valuation';
import { Stage4ComputedBundle, Stage4SavedConfig } from '../../types/dcfValuation';
import { Stage2CostOfCapitalResult } from '../../tools/costOfCapitalEngine';
import { MacroBenchmarkComparison } from '../../tools/macroKluRegistry';
import { Stage4BaseValuationSection } from './Stage4BaseValuationSection';
import { Stage4DlocDlomSection } from './Stage4DlocDlomSection';
import { formatIdr, formatNumber, formatPct } from '../../utils/formatters';

interface Stage4ValuationProps {
  project: ValuationProject;
  macroBenchmark: MacroBenchmarkComparison;
  valuation: ValuationResult;
  effectiveInputs: ValuationInputs;
  costOfCapital: Stage2CostOfCapitalResult;
  stage4Bundle: Stage4ComputedBundle;
  onChangeProject: (updater: (prev: ValuationProject) => ValuationProject) => void;
  onProceedToStage5?: () => void;
}

export const Stage4Valuation: React.FC<Stage4ValuationProps> = ({
  project,
  macroBenchmark,
  valuation,
  effectiveInputs,
  costOfCapital,
  stage4Bundle,
  onChangeProject,
  onProceedToStage5,
}) => {
  const [activePart, setActivePart] = useState<'4A' | '4B'>('4A');

  const handleUpdateStage4Config = (
    updater: (prev: Stage4SavedConfig) => Stage4SavedConfig
  ) => {
    onChangeProject((prev) => {
      const nextConfig = updater(stage4Bundle.resolvedConfig);
      return {
        ...prev,
        stage4: {
          ...prev.stage4,
          config: nextConfig,
        },
      };
    });
  };

  const wf = stage4Bundle.waterfall;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Tahap 4 — Proses Valuasi (Indikasi Nilai Dasar &amp; DLOC/DLOM)
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Alur berurutan: <strong>4A</strong> Indikasi Nilai Dasar 100% Ekuitas (DCF FCFF/FCFE, NTAV, atau Rekonsiliasi Multi-Metode) →{' '}
            <strong>4B</strong> Penyesuaian DLOC &amp; DLOM (Waterfall SPI 330 / PMK 79/2023) · Acuan Basis T-1 ({macroBenchmark.macroReferenceYear}) menuju Tahun Penilaian T ({macroBenchmark.valuationYear}).
          </p>
        </div>
      </div>

      {/* Permanent Final Stage 4 Summary Strip (5 Non-Wrapping KPI Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] font-medium text-slate-500">
            Ekuitas 100% Pra-Diskon (4A)
          </div>
          <div className="text-sm font-bold text-slate-900 num whitespace-nowrap mt-1">
            {formatIdr(wf.step1BaseEquity100Pct)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 truncate" title={stage4Bundle.baseApproachLabel}>
            {stage4Bundle.resolvedConfig.activeApproachMode === 'dcf'
              ? `DCF ${stage4Bundle.resolvedConfig.activeMethod} · WACC ${valuation.waccPct.toFixed(2)}%`
              : stage4Bundle.resolvedConfig.activeApproachMode === 'ntav'
                ? `NTAV Basis T-1 (${stage4Bundle.ntavDetails.t0Year})`
                : 'Rekonsiliasi Multi-Metode'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] font-medium text-slate-500">
            Potongan DLOC &amp; DLOM (4B)
          </div>
          <div className="text-sm font-bold text-rose-700 num whitespace-nowrap mt-1">
            ({formatIdr(wf.totalDiscountRp)})
          </div>
          <div className="text-[11px] text-slate-500 num mt-0.5">
            DLOC {wf.step2DlocPctApplied.toFixed(1)}% · DLOM {wf.step3DlomPctApplied.toFixed(1)}% (Ef. −{wf.totalEffectiveDiscountPct.toFixed(1)}%)
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] font-medium text-slate-500">
            Ekuitas 100% Pasca-Diskon (FMV)
          </div>
          <div className="text-sm font-bold text-blue-700 num whitespace-nowrap mt-1">
            {formatIdr(wf.step3FinalFairValueOfEquity)}
          </div>
          <div className="text-[11px] text-slate-500 num mt-0.5">
            PBV Implied {valuation.priceToBookRatio.toFixed(2)}x{wf.isFloorSptActive ? ' · Floor SPT' : ''}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-3.5">
          <div className="text-[11px] font-medium text-slate-500">
            Nilai Wajar per Lembar Saham
          </div>
          <div className="text-sm font-bold text-slate-900 num whitespace-nowrap mt-1">
            {formatIdr(wf.step4ValuePerSharePostDiscounts)}
          </div>
          <div className="text-[11px] text-slate-500 num mt-0.5">
            {formatNumber(wf.totalShares)} lbr beredar · Nom. {formatIdr(valuation.parValuePerShare)}
          </div>
        </div>

        <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-3.5">
          <div className="text-[11px] font-semibold text-emerald-800">
            Nilai Wajar Porsi Dialihkan
          </div>
          <div className="text-sm font-bold text-emerald-950 num whitespace-nowrap mt-1">
            {formatIdr(wf.step4TransferredSharesValue)}
          </div>
          <div className="text-[11px] text-emerald-800 num mt-0.5">
            {formatNumber(wf.sharesTransferred)} lbr ({formatPct(wf.ownershipPct)}) → Tahap 5
          </div>
        </div>
      </div>

      {/* Sequential Part Switcher: 4A -> 4B */}
      <div className="bg-white border border-slate-200 rounded-lg p-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <button
          type="button"
          onClick={() => setActivePart('4A')}
          className={`flex-1 flex items-center justify-between gap-3 px-4 py-2.5 rounded-md text-left transition-colors ${
            activePart === '4A'
              ? 'bg-slate-900 text-white'
              : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Calculator className="w-4 h-4 shrink-0" />
            <div>
              <div className="text-xs font-bold">Bagian 4A · Indikasi Nilai Dasar</div>
              <div
                className={`text-[11px] ${
                  activePart === '4A' ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                DCF (FCFF/FCFE), NTAV &amp; Rekonsiliasi Multi-Metode
              </div>
            </div>
          </div>
          <span
            className={`text-xs font-semibold num whitespace-nowrap ${
              activePart === '4A' ? 'text-blue-300' : 'text-slate-800'
            }`}
          >
            {formatIdr(wf.step1BaseEquity100Pct)}
          </span>
        </button>

        <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 hidden sm:block" />

        <button
          type="button"
          onClick={() => setActivePart('4B')}
          className={`flex-1 flex items-center justify-between gap-3 px-4 py-2.5 rounded-md text-left transition-colors ${
            activePart === '4B'
              ? 'bg-slate-900 text-white'
              : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Scale className="w-4 h-4 shrink-0" />
            <div>
              <div className="text-xs font-bold">Bagian 4B · Penyesuaian DLOC &amp; DLOM</div>
              <div
                className={`text-[11px] ${
                  activePart === '4B' ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                Kuesioner Matriks, Waterfall &amp; Nilai Porsi Dialihkan
              </div>
            </div>
          </div>
          <span
            className={`text-xs font-semibold num whitespace-nowrap ${
              activePart === '4B' ? 'text-emerald-300' : 'text-emerald-700'
            }`}
          >
            {formatIdr(wf.step3FinalFairValueOfEquity)}
          </span>
        </button>
      </div>

      {/* Active Section Content */}
      {activePart === '4A' ? (
        <Stage4BaseValuationSection
          project={project}
          macroBenchmark={macroBenchmark}
          costOfCapital={costOfCapital}
          effectiveInputs={effectiveInputs}
          bundle={stage4Bundle}
          onChangeProject={onChangeProject}
          onUpdateStage4Config={handleUpdateStage4Config}
          onProceedTo4B={() => setActivePart('4B')}
        />
      ) : (
        <>
          <Stage4DlocDlomSection
            project={project}
            bundle={stage4Bundle}
            onUpdateStage4Config={handleUpdateStage4Config}
            onBackTo4A={() => setActivePart('4A')}
          />

          {/* Stage 5 Linkage Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg px-5 py-3.5">
            <div className="flex items-center gap-2 text-xs text-slate-700">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Nilai Wajar per Lembar (<strong className="num">{formatIdr(valuation.fairValuePerShare)}</strong>) &amp;
                Nilai Porsi Dialihkan (<strong className="num">{formatIdr(valuation.fairValueTransferredPortion)}</strong>)
                tersimpan lokal dan otomatis terhubung ke Tahap 5 (Capital Gain &amp; PPh).
              </span>
            </div>
            {onProceedToStage5 && (
              <button
                type="button"
                onClick={onProceedToStage5}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-emerald-700 hover:bg-emerald-800 text-white transition-colors whitespace-nowrap"
              >
                Lanjut ke Tahap 5 (Capital Gain &amp; PPh)
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
};
