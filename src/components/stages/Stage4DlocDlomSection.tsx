import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  RotateCcw,
  Scale,
  ShieldCheck,
  Sliders,
  Table as TableIcon,
} from 'lucide-react';
import {
  Stage4ComputedBundle,
  Stage4SavedConfig,
} from '../../types/dcfValuation';
import {
  JenisPerusahaan,
  PengendalianSaham,
  SahamYangDinilai,
} from '../../types/dlom';
import { ValuationProject } from '../../types/valuation';
import {
  DLOM_BENCHMARKS,
  cloneInitialDlomFactors,
  generateDlomMarkdownTable,
  getValidPengendalianOptions,
} from '../../tools/dlomCalculations';
import {
  cloneInitialDlocFactors,
  generateDlocMarkdownTable,
} from '../../tools/dlocCalculations';
import { generateWaterfallMarkdownTable } from '../../tools/dcfValuationCalculations';
import { formatIdr, formatNumber, formatPct } from '../../utils/formatters';

interface Stage4DlocDlomSectionProps {
  project: ValuationProject;
  bundle: Stage4ComputedBundle;
  onUpdateStage4Config: (updater: (prev: Stage4SavedConfig) => Stage4SavedConfig) => void;
  onBackTo4A: () => void;
}

interface SyncedSliderProps {
  label: string;
  value: number;
  onChange: (val: number) => void;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  helper?: string;
}

const SyncedSlider: React.FC<SyncedSliderProps> = ({
  label,
  value,
  onChange,
  min,
  max,
  step = 0.5,
  disabled = false,
  helper,
}) => {
  const safeVal = Number.isFinite(value) ? value : 0;
  const clamped = Math.min(max, Math.max(min, safeVal));
  return (
    <div className={`space-y-1.5 ${disabled ? 'opacity-50' : ''}`}>
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-medium text-slate-700 leading-tight">{label}</label>
        <div className="flex items-center gap-1 shrink-0">
          <input
            type="number"
            step={step}
            min={0}
            max={95}
            disabled={disabled}
            value={safeVal}
            onChange={(e) => {
              const parsed = parseFloat(e.target.value);
              onChange(Number.isFinite(parsed) ? Math.max(0, Math.min(95, parsed)) : 0);
            }}
            className="w-20 h-7 px-2 text-xs num font-semibold text-right border border-slate-300 rounded bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100"
          />
          <span className="text-[11px] text-slate-500">%</span>
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        value={clamped}
        onChange={(e) => {
          const parsed = parseFloat(e.target.value);
          onChange(Number.isFinite(parsed) ? parsed : 0);
        }}
        className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-700"
      />
      {helper && <p className="text-[11px] text-slate-500">{helper}</p>}
    </div>
  );
};

export const Stage4DlocDlomSection: React.FC<Stage4DlocDlomSectionProps> = ({
  project,
  bundle,
  onUpdateStage4Config,
  onBackTo4A,
}) => {
  const [showMasterTable, setShowMasterTable] = useState(false);
  const [activeQuestionnaireTab, setActiveQuestionnaireTab] = useState<'dloc' | 'dlom'>('dloc');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const {
    resolvedConfig,
    baseIndicatedEquity100Pct,
    baseApproachLabel,
    effectiveJenisPerusahaan,
    effectiveSahamYangDinilai,
    effectivePengendalian,
    activeBenchmark,
    dlocResult,
    dlomResult,
    effectiveApplyDloc,
    waterfall,
  } = bundle;

  const validPengendalianOptions = getValidPengendalianOptions(effectiveSahamYangDinilai);

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleSelectDlocOption = (factorId: string, optionLabel: string) => {
    onUpdateStage4Config((prev) => ({
      ...prev,
      dlocFactors: prev.dlocFactors.map((f) => {
        if (f.id !== factorId) return f;
        const opt = f.options.find((o) => o.label === optionLabel);
        return {
          ...f,
          selectedLabel: optionLabel,
          score: opt ? opt.score : 1.0,
        };
      }),
    }));
  };

  const handleSelectDlomOption = (factorId: string, optionLabel: string) => {
    onUpdateStage4Config((prev) => ({
      ...prev,
      dlomFactors: prev.dlomFactors.map((f) => {
        if (f.id !== factorId) return f;
        const opt = f.options.find((o) => o.label === optionLabel);
        return {
          ...f,
          selectedLabel: optionLabel,
          score: opt ? opt.score : 0.5,
        };
      }),
    }));
  };

  const handleResetQuestionnaires = () => {
    onUpdateStage4Config((prev) => ({
      ...prev,
      jenisPerusahaanOverride: undefined,
      sahamYangDinilaiOverride: undefined,
      pengendalian: 'Normal',
      dlocFactors: cloneInitialDlocFactors(),
      dlomFactors: cloneInitialDlomFactors(),
      isCustomDlocRange: false,
      isCustomDlomRange: false,
      applyDlocOverride: undefined,
      applyDlom: true,
      useManualDiscountOverride: false,
    }));
  };

  return (
    <div className="space-y-5">
      {/* 1. Sequential Input Bridge from 4A + Object Profile Synced from Identitas WP */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
              Bagian 4B · Penyesuaian DLOC &amp; DLOM (Sesudah Indikasi Nilai Dasar 4A)
            </span>
            <h3 className="text-base font-bold text-slate-900 mt-0.5">
              Matriks Pertimbangan DLOC, DLOM &amp; Rekapitulasi Waterfall (SPI 330 / PMK 79/2023)
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Mengambil Indikasi Nilai Ekuitas 100% dari Bagian 4A (
              <strong className="text-slate-900 num">{formatIdr(baseIndicatedEquity100Pct)}</strong> ·{' '}
              {baseApproachLabel}) dan porsi saham dialihkan dari Identitas Wajib Pajak.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onBackTo4A}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Kembali ke 4A
            </button>
            <button
              type="button"
              onClick={handleResetQuestionnaires}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Default
            </button>
          </div>
        </div>

        {/* Share Structure Synced Banner */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-3 border-t border-slate-100">
          <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
            <div className="text-[11px] text-slate-500">Saham Dialihkan (Identitas WP)</div>
            <div className="text-sm font-bold text-slate-900 num mt-0.5 whitespace-nowrap">
              {formatNumber(waterfall.sharesTransferred)} / {formatNumber(waterfall.totalShares)} lbr
            </div>
            <div className="text-[11px] text-blue-700 font-medium num">
              Porsi: {formatPct(waterfall.ownershipPct)} ({waterfall.ownershipPct < 50 ? 'Minoritas' : 'Mayoritas'})
            </div>
          </div>

          <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
            <label className="block text-[11px] text-slate-500 mb-1">
              Jenis Perusahaan (Status Badan: {project.metadata.legalEntityType})
            </label>
            <select
              value={effectiveJenisPerusahaan}
              onChange={(e) =>
                onUpdateStage4Config((prev) => ({
                  ...prev,
                  jenisPerusahaanOverride: e.target.value as JenisPerusahaan,
                }))
              }
              className="w-full h-8 px-2 text-xs font-medium border border-slate-300 rounded bg-white text-slate-900"
            >
              <option value="Non Terbuka (Ttp)">1 — Non Terbuka (Ttp)</option>
              <option value="Terbuka (Tbk)">2 — Terbuka (Tbk)</option>
            </select>
          </div>

          <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
            <label className="block text-[11px] text-slate-500 mb-1">
              Status Kepemilikan Dinilai
            </label>
            <select
              value={effectiveSahamYangDinilai}
              onChange={(e) => {
                const nextSaham = e.target.value as SahamYangDinilai;
                const validNext = getValidPengendalianOptions(nextSaham);
                onUpdateStage4Config((prev) => ({
                  ...prev,
                  sahamYangDinilaiOverride: nextSaham,
                  pengendalian: validNext.includes(prev.pengendalian)
                    ? prev.pengendalian
                    : validNext[0],
                }));
              }}
              className="w-full h-8 px-2 text-xs font-medium border border-slate-300 rounded bg-white text-slate-900"
            >
              <option value="Minoritas">B — Minoritas (&lt; 50%)</option>
              <option value="Mayoritas">A — Mayoritas (≥ 50%)</option>
            </select>
          </div>

          <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
            <label className="block text-[11px] text-slate-500 mb-1">
              Tingkat Pengendalian
            </label>
            <select
              value={effectivePengendalian}
              onChange={(e) =>
                onUpdateStage4Config((prev) => ({
                  ...prev,
                  pengendalian: e.target.value as PengendalianSaham,
                }))
              }
              className="w-full h-8 px-2 text-xs font-medium border border-slate-300 rounded bg-white text-slate-900"
            >
              {validPengendalianOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Active Benchmark Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-md bg-blue-50/60 border border-blue-200 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-800">
            <span>
              Kombinasi Acuan:{' '}
              <strong className="num text-blue-900">
                #{activeBenchmark.kodeUrut} · {activeBenchmark.kodeGrid} ({activeBenchmark.kodeMnemonic})
              </strong>
            </span>
            <span>
              Rentang DLOC: <strong className="num">{activeBenchmark.rangeDlocPcDisplay}</strong>
            </span>
            <span>
              Rentang DLOM: <strong className="num">{activeBenchmark.rangeDlomDisplay}</strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowMasterTable((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
          >
            <TableIcon className="w-3.5 h-3.5" />
            {showMasterTable ? 'Sembunyikan Tabel Matriks 8 Aturan' : 'Lihat Tabel Matriks 8 Aturan'}
            {showMasterTable ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {showMasterTable && (
          <div className="overflow-x-auto border border-slate-200 rounded-md">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2 px-2.5 text-center font-semibold">No</th>
                  <th className="py-2 px-2.5 text-left font-semibold">Jenis Perusahaan</th>
                  <th className="py-2 px-2.5 text-left font-semibold">Saham</th>
                  <th className="py-2 px-2.5 text-left font-semibold">Pengendalian</th>
                  <th className="py-2 px-2.5 text-center font-semibold">Kode</th>
                  <th className="py-2 px-2.5 text-center font-semibold">Range DLOC/PC</th>
                  <th className="py-2 px-2.5 text-center font-semibold">Range DLOM</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {DLOM_BENCHMARKS.map((b) => {
                  const isActive = b.kodeUrut === activeBenchmark.kodeUrut;
                  return (
                    <tr
                      key={b.kodeUrut}
                      onClick={() =>
                        onUpdateStage4Config((prev) => ({
                          ...prev,
                          jenisPerusahaanOverride: b.jenisPerusahaan,
                          sahamYangDinilaiOverride: b.sahamYangDinilai,
                          pengendalian: b.pengendalian,
                        }))
                      }
                      className={`cursor-pointer transition-colors ${
                        isActive ? 'bg-blue-50 font-semibold text-blue-950' : 'hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <td className="py-2 px-2.5 text-center num">{b.kodeUrut}</td>
                      <td className="py-2 px-2.5">{b.jenisPerusahaan}</td>
                      <td className="py-2 px-2.5">{b.sahamYangDinilai}</td>
                      <td className="py-2 px-2.5">{b.pengendalian}</td>
                      <td className="py-2 px-2.5 text-center num">
                        {b.kodeGrid} ({b.kodeMnemonic})
                      </td>
                      <td className="py-2 px-2.5 text-center num">{b.rangeDlocPcDisplay}</td>
                      <td className="py-2 px-2.5 text-center num">{b.rangeDlomDisplay}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 2. Mode Sumber Diskon & Toggle Penerapan DLOC / DLOM */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-slate-600" />
            <h4 className="text-sm font-semibold text-slate-900">
              Pengaturan Sumber &amp; Penerapan Diskon Waterfall
            </h4>
          </div>

          <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() =>
                onUpdateStage4Config((prev) => ({ ...prev, useManualDiscountOverride: false }))
              }
              className={`px-3 py-1 text-xs font-semibold rounded transition-colors ${
                !resolvedConfig.useManualDiscountOverride
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tersinkron Kuesioner (Defensibel)
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateStage4Config((prev) => ({
                  ...prev,
                  useManualDiscountOverride: true,
                  manualDlocPct: prev.useManualDiscountOverride
                    ? prev.manualDlocPct
                    : dlocResult.nilaiDlocFinalPct,
                  manualDlomPct: prev.useManualDiscountOverride
                    ? prev.manualDlomPct
                    : dlomResult.nilaiDlomFinalPct,
                }))
              }
              className={`px-3 py-1 text-xs font-semibold rounded transition-colors ${
                resolvedConfig.useManualDiscountOverride
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Override Simulasi Manual
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          {/* DLOC toggle & value */}
          <div className="p-3.5 rounded-md border border-slate-200 bg-slate-50/50 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={effectiveApplyDloc}
                  onChange={(e) =>
                    onUpdateStage4Config((prev) => ({
                      ...prev,
                      applyDlocOverride: e.target.checked,
                    }))
                  }
                  className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                Terapkan DLOC (Lack of Control)
              </label>
              <span className="text-sm font-bold text-slate-900 num">
                {waterfall.step2DlocPctApplied.toFixed(2)}%
              </span>
            </div>

            {resolvedConfig.useManualDiscountOverride ? (
              <SyncedSlider
                label="Besaran DLOC Manual"
                value={resolvedConfig.manualDlocPct}
                onChange={(v) =>
                  onUpdateStage4Config((prev) => ({ ...prev, manualDlocPct: v }))
                }
                min={0}
                max={75}
                step={0.5}
                disabled={!effectiveApplyDloc}
                helper={`Rentang acuan matriks: ${activeBenchmark.rangeDlocPcDisplay}`}
              />
            ) : (
              <p className="text-xs text-slate-600">
                Hasil Kuesioner 5 Faktor: <strong className="num">{dlocResult.totalScore}/5</strong> →{' '}
                <strong className="num text-slate-900">{dlocResult.nilaiDlocFinalPct.toFixed(2)}%</strong>{' '}
                (Rentang {dlocResult.rangeMinPct}%–{dlocResult.rangeMaxPct}%).
              </p>
            )}
          </div>

          {/* DLOM toggle & value */}
          <div className="p-3.5 rounded-md border border-slate-200 bg-slate-50/50 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={resolvedConfig.applyDlom}
                  onChange={(e) =>
                    onUpdateStage4Config((prev) => ({ ...prev, applyDlom: e.target.checked }))
                  }
                  className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                Terapkan DLOM (Lack of Marketability)
              </label>
              <span className="text-sm font-bold text-slate-900 num">
                {waterfall.step3DlomPctApplied.toFixed(2)}%
              </span>
            </div>

            {resolvedConfig.useManualDiscountOverride ? (
              <SyncedSlider
                label="Besaran DLOM Manual"
                value={resolvedConfig.manualDlomPct}
                onChange={(v) =>
                  onUpdateStage4Config((prev) => ({ ...prev, manualDlomPct: v }))
                }
                min={0}
                max={65}
                step={0.5}
                disabled={!resolvedConfig.applyDlom}
                helper={`Rentang acuan matriks: ${activeBenchmark.rangeDlomDisplay}`}
              />
            ) : (
              <p className="text-xs text-slate-600">
                Hasil Kuesioner 10 Faktor: <strong className="num">{dlomResult.totalScore}/10</strong> →{' '}
                <strong className="num text-slate-900">{dlomResult.nilaiDlomFinalPct.toFixed(2)}%</strong>{' '}
                (Rentang {dlomResult.rangeMinPct}%–{dlomResult.rangeMaxPct}%).
              </p>
            )}
          </div>
        </div>
      </div>

      {/* 3. Kuesioner Matriks DLOC (5 Faktor) & DLOM (10 Faktor) */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setActiveQuestionnaireTab('dloc')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors ${
                activeQuestionnaireTab === 'dloc'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              1. Kuesioner DLOC — 5 Faktor ({dlocResult.nilaiDlocFinalPct.toFixed(2)}%)
            </button>
            <button
              type="button"
              onClick={() => setActiveQuestionnaireTab('dlom')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors ${
                activeQuestionnaireTab === 'dlom'
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              2. Kuesioner DLOM — 10 Faktor ({dlomResult.nilaiDlomFinalPct.toFixed(2)}%)
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              activeQuestionnaireTab === 'dloc'
                ? handleCopy(
                    generateDlocMarkdownTable(
                      resolvedConfig.dlocFactors,
                      dlocResult,
                      project.metadata.companyName
                    ),
                    'dloc_md'
                  )
                : handleCopy(
                    generateDlomMarkdownTable(
                      resolvedConfig.dlomFactors,
                      dlomResult,
                      project.metadata.companyName
                    ),
                    'dlom_md'
                  )
            }
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium border border-slate-300 rounded bg-white hover:bg-slate-50 text-slate-700"
          >
            {copiedKey === (activeQuestionnaireTab === 'dloc' ? 'dloc_md' : 'dlom_md') ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            Salin KKP {activeQuestionnaireTab.toUpperCase()}
          </button>
        </div>

        {activeQuestionnaireTab === 'dloc' ? (
          <div className="p-5 space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="py-2 px-3 text-center font-semibold w-10">No</th>
                    <th className="py-2 px-3 text-left font-semibold w-48">Faktor Pertimbangan</th>
                    <th className="py-2 px-3 text-left font-semibold">Hubungan dengan Pemegang Saham</th>
                    <th className="py-2 px-3 text-left font-semibold w-44">Pilihan Kondisi</th>
                    <th className="py-2 px-3 text-right font-semibold w-16">Skor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {resolvedConfig.dlocFactors.map((f) => (
                    <tr key={f.id} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-3 text-center num text-slate-500">{f.no}</td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{f.faktor}</td>
                      <td className="py-2.5 px-3 text-slate-600 leading-relaxed">
                        {f.hubunganPerusahaan}
                      </td>
                      <td className="py-2.5 px-3">
                        <select
                          value={f.selectedLabel}
                          onChange={(e) => handleSelectDlocOption(f.id, e.target.value)}
                          className="w-full h-8 px-2 text-xs font-medium border border-slate-300 rounded bg-white text-slate-900"
                        >
                          {f.options.map((opt) => (
                            <option key={opt.label} value={opt.label}>
                              {opt.label} ({opt.score})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-3 text-right num font-bold text-slate-900">
                        {f.score.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50 font-bold">
                    <td colSpan={4} className="py-2.5 px-3 text-right text-slate-800">
                      Total Skor DLOC (Maksimum {dlocResult.maxScore})
                    </td>
                    <td className="py-2.5 px-3 text-right num text-blue-700">
                      {dlocResult.totalScore.toFixed(2)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Custom DLOC Range + Formula Summary */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100 items-start">
              <div className="space-y-2.5">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={resolvedConfig.isCustomDlocRange}
                    onChange={(e) =>
                      onUpdateStage4Config((prev) => ({
                        ...prev,
                        isCustomDlocRange: e.target.checked,
                        customDlocMin: prev.customDlocMin ?? activeBenchmark.rangeDlocMinPct,
                        customDlocMax: prev.customDlocMax ?? activeBenchmark.rangeDlocMaxPct,
                      }))
                    }
                    className="rounded border-slate-300 text-blue-700"
                  />
                  Sesuaikan Rentang Batas DLOC secara Kustom
                </label>
                {resolvedConfig.isCustomDlocRange && (
                  <div className="grid grid-cols-2 gap-3 p-3 rounded-md bg-slate-50 border border-slate-200">
                    <SyncedSlider
                      label="Batas Bawah DLOC"
                      value={resolvedConfig.customDlocMin ?? activeBenchmark.rangeDlocMinPct}
                      onChange={(v) =>
                        onUpdateStage4Config((prev) => ({ ...prev, customDlocMin: v }))
                      }
                      min={0}
                      max={60}
                      step={1}
                    />
                    <SyncedSlider
                      label="Batas Atas DLOC"
                      value={resolvedConfig.customDlocMax ?? activeBenchmark.rangeDlocMaxPct}
                      onChange={(v) =>
                        onUpdateStage4Config((prev) => ({ ...prev, customDlocMax: v }))
                      }
                      min={10}
                      max={80}
                      step={1}
                    />
                  </div>
                )}
              </div>

              <div className="p-3.5 rounded-md bg-slate-50 border border-slate-200 text-xs space-y-1">
                <div className="font-semibold text-slate-900">Rumus Perhitungan DLOC</div>
                <div className="text-slate-600 num">
                  DLOC = {dlocResult.rangeMinPct}% + ({dlocResult.totalScore} / {dlocResult.maxScore}) × (
                  {dlocResult.rangeMaxPct}% − {dlocResult.rangeMinPct}%) ={' '}
                  <strong className="text-blue-700">{dlocResult.nilaiDlocFinalPct.toFixed(2)}%</strong>
                </div>
                <p className="text-[11px] text-slate-500 pt-1">{dlocResult.justifikasiPenilai}</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-5 space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="py-2 px-3 text-center font-semibold w-10">No</th>
                    <th className="py-2 px-3 text-left font-semibold w-48">Faktor Pertimbangan</th>
                    <th className="py-2 px-3 text-left font-semibold">Kondisi Perusahaan dalam Industri</th>
                    <th className="py-2 px-3 text-left font-semibold w-48">Nilai Marketabilitas</th>
                    <th className="py-2 px-3 text-right font-semibold w-16">Skor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {resolvedConfig.dlomFactors.map((f) => (
                    <tr key={f.id} className="hover:bg-slate-50/60">
                      <td className="py-2.5 px-3 text-center num text-slate-500">{f.no}</td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{f.faktor}</td>
                      <td className="py-2.5 px-3 text-slate-600 leading-relaxed">
                        {f.kondisiPerusahaan}
                      </td>
                      <td className="py-2.5 px-3">
                        <select
                          value={f.selectedLabel}
                          onChange={(e) => handleSelectDlomOption(f.id, e.target.value)}
                          className="w-full h-8 px-2 text-xs font-medium border border-slate-300 rounded bg-white text-slate-900"
                        >
                          {f.options.map((opt) => (
                            <option key={opt.label} value={opt.label}>
                              {opt.label} ({opt.score})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-3 text-right num font-bold text-slate-900">
                        {f.score.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50 font-bold">
                    <td colSpan={4} className="py-2.5 px-3 text-right text-slate-800">
                      Total Skor DLOM (Maksimum {dlomResult.maxScore})
                    </td>
                    <td className="py-2.5 px-3 text-right num text-blue-700">
                      {dlomResult.totalScore.toFixed(2)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Custom DLOM Range + Formula Summary */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100 items-start">
              <div className="space-y-2.5">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={resolvedConfig.isCustomDlomRange}
                    onChange={(e) =>
                      onUpdateStage4Config((prev) => ({
                        ...prev,
                        isCustomDlomRange: e.target.checked,
                        customDlomMin: prev.customDlomMin ?? activeBenchmark.rangeMinPct,
                        customDlomMax: prev.customDlomMax ?? activeBenchmark.rangeMaxPct,
                      }))
                    }
                    className="rounded border-slate-300 text-blue-700"
                  />
                  Sesuaikan Rentang Batas DLOM secara Kustom
                </label>
                {resolvedConfig.isCustomDlomRange && (
                  <div className="grid grid-cols-2 gap-3 p-3 rounded-md bg-slate-50 border border-slate-200">
                    <SyncedSlider
                      label="Batas Bawah DLOM"
                      value={resolvedConfig.customDlomMin ?? activeBenchmark.rangeMinPct}
                      onChange={(v) =>
                        onUpdateStage4Config((prev) => ({ ...prev, customDlomMin: v }))
                      }
                      min={0}
                      max={50}
                      step={1}
                    />
                    <SyncedSlider
                      label="Batas Atas DLOM"
                      value={resolvedConfig.customDlomMax ?? activeBenchmark.rangeMaxPct}
                      onChange={(v) =>
                        onUpdateStage4Config((prev) => ({ ...prev, customDlomMax: v }))
                      }
                      min={10}
                      max={65}
                      step={1}
                    />
                  </div>
                )}
              </div>

              <div className="p-3.5 rounded-md bg-slate-50 border border-slate-200 text-xs space-y-1">
                <div className="font-semibold text-slate-900">Rumus Perhitungan DLOM</div>
                <div className="text-slate-600 num">
                  DLOM = {dlomResult.rangeMinPct}% + ({dlomResult.totalScore} / {dlomResult.maxScore}) × (
                  {dlomResult.rangeMaxPct}% − {dlomResult.rangeMinPct}%) ={' '}
                  <strong className="text-blue-700">{dlomResult.nilaiDlomFinalPct.toFixed(2)}%</strong>
                </div>
                <p className="text-[11px] text-slate-500 pt-1">{dlomResult.justifikasiPenilai}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 4. Rekapitulasi Waterfall 4 Tahap (SPI 330 & PMK 79/2023) */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Scale className="w-4 h-4 text-blue-700" />
              Rekapitulasi Waterfall Akhir (Indikasi 4A → DLOC → DLOM → Nilai Porsi Dialihkan)
            </h4>
            <p className="text-xs text-slate-500">
              Penerapan diskon bertingkat (sequential multiplicative) sesuai SPI 330 &amp; PMK 79/2023 · otomatis diteruskan ke Tahap 5.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                handleCopy(
                  generateWaterfallMarkdownTable(waterfall, project.metadata.companyName),
                  'wf_md'
                )
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium border border-slate-300 rounded bg-white hover:bg-slate-50 text-slate-700"
            >
              {copiedKey === 'wf_md' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              Tabel Waterfall
            </button>
            <button
              type="button"
              onClick={() => handleCopy(waterfall.taxAuditNarrative, 'wf_nar')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium border border-slate-300 rounded bg-white hover:bg-slate-50 text-slate-700"
            >
              {copiedKey === 'wf_nar' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              Narasi Audit
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {waterfall.isFloorSptActive && (
            <div className="p-3.5 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <strong>Aturan Pengaman Batas Bawah (Safety Floor SPT) Aktif:</strong> Karena nilai
                indikasi pasca-diskon ≤ Rp 0, Nilai Pasar Wajar per lembar dialihkan menggunakan
                Nilai Buku Ekuitas SPT Basis T-1 sebesar{' '}
                <strong className="num">{formatIdr(waterfall.floorValuePerShare)}/lembar</strong>.
              </div>
            </div>
          )}

          {/* Executive Waterfall Table */}
          <div className="overflow-x-auto border border-slate-200 rounded-md">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2.5 px-4 text-center font-semibold w-16">Tahap</th>
                  <th className="py-2.5 px-4 text-left font-semibold">Komponen Penyesuaian Nilai</th>
                  <th className="py-2.5 px-4 text-right font-semibold w-36">Persentase / Basis</th>
                  <th className="py-2.5 px-4 text-right font-semibold w-48">Nilai (Rp)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-2.5 px-4 text-center font-semibold text-slate-500">1</td>
                  <td className="py-2.5 px-4 font-semibold text-slate-900">
                    Indikasi Nilai Ekuitas 100% — Sebelum Diskon ({baseApproachLabel})
                  </td>
                  <td className="py-2.5 px-4 text-right num text-slate-600">100,00%</td>
                  <td className="py-2.5 px-4 text-right num font-bold text-slate-900 whitespace-nowrap">
                    {formatIdr(waterfall.step1BaseEquity100Pct)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-center font-semibold text-slate-500">2</td>
                  <td className="py-2.5 px-4 text-slate-700">
                    (−) Potongan DLOC — Discount for Lack of Control{' '}
                    {!waterfall.applyDloc && <span className="text-slate-400">(Tidak diterapkan)</span>}
                  </td>
                  <td className="py-2.5 px-4 text-right num text-rose-700">
                    −{waterfall.step2DlocPctApplied.toFixed(2)}%
                  </td>
                  <td className="py-2.5 px-4 text-right num text-rose-700 whitespace-nowrap">
                    ({formatIdr(waterfall.step2DlocDiscountRp)})
                  </td>
                </tr>
                <tr className="bg-slate-50/70">
                  <td className="py-2.5 px-4 text-center text-slate-400">—</td>
                  <td className="py-2.5 px-4 font-semibold text-slate-800">
                    Marketable Minority Value (Nilai Ekuitas 100% Pasca-DLOC)
                  </td>
                  <td className="py-2.5 px-4 text-right num text-slate-600">
                    {(100 - waterfall.step2DlocPctApplied).toFixed(2)}%
                  </td>
                  <td className="py-2.5 px-4 text-right num font-semibold text-slate-900 whitespace-nowrap">
                    {formatIdr(waterfall.step2MarketableMinorityValue)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-center font-semibold text-slate-500">3</td>
                  <td className="py-2.5 px-4 text-slate-700">
                    (−) Potongan DLOM — Discount for Lack of Marketability{' '}
                    {!waterfall.applyDlom && <span className="text-slate-400">(Tidak diterapkan)</span>}
                  </td>
                  <td className="py-2.5 px-4 text-right num text-rose-700">
                    −{waterfall.step3DlomPctApplied.toFixed(2)}%
                  </td>
                  <td className="py-2.5 px-4 text-right num text-rose-700 whitespace-nowrap">
                    ({formatIdr(waterfall.step3DlomDiscountRp)})
                  </td>
                </tr>
                <tr className="bg-blue-50/70 border-t-2 border-blue-200">
                  <td className="py-3 px-4 text-center font-bold text-blue-800">4</td>
                  <td className="py-3 px-4 font-bold text-slate-900">
                    Nilai Pasar Wajar (FMV) Ekuitas 100% — Setelah DLOC &amp; DLOM
                  </td>
                  <td className="py-3 px-4 text-right num font-semibold text-blue-800">
                    Efektif −{waterfall.totalEffectiveDiscountPct.toFixed(2)}%
                  </td>
                  <td className="py-3 px-4 text-right num text-sm font-bold text-blue-900 whitespace-nowrap">
                    {formatIdr(waterfall.step3FinalFairValueOfEquity)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 text-center text-slate-400">—</td>
                  <td className="py-2.5 px-4 font-semibold text-slate-800">
                    Nilai Wajar per Lembar Saham (FMV / {formatNumber(waterfall.totalShares)} lembar beredar)
                  </td>
                  <td className="py-2.5 px-4 text-right num text-slate-600">
                    Pra-diskon: {formatIdr(waterfall.step1ValuePerSharePreDiscounts)}
                  </td>
                  <td className="py-2.5 px-4 text-right num font-bold text-slate-900 whitespace-nowrap">
                    {formatIdr(waterfall.step4ValuePerSharePostDiscounts)}
                  </td>
                </tr>
                <tr className="bg-emerald-50/70">
                  <td className="py-3 px-4 text-center text-emerald-700 font-bold">★</td>
                  <td className="py-3 px-4 font-bold text-emerald-950">
                    Total Nilai Pasar Wajar Porsi Saham Dialihkan ({formatNumber(waterfall.sharesTransferred)} lembar)
                  </td>
                  <td className="py-3 px-4 text-right num font-semibold text-emerald-800">
                    {formatPct(waterfall.ownershipPct)}
                  </td>
                  <td className="py-3 px-4 text-right num text-sm font-bold text-emerald-900 whitespace-nowrap">
                    {formatIdr(waterfall.step4TransferredSharesValue)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Tax Audit Narrative Box */}
          <div className="p-3.5 rounded-md bg-slate-50 border border-slate-200 space-y-1">
            <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-700" />
              Narasi Kertas Kerja Audit Waterfall (Siap Laporan &amp; Tahap 5)
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">{waterfall.taxAuditNarrative}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
