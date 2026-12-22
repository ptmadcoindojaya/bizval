import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Layers,
  RotateCcw,
  Scale,
  SlidersHorizontal,
} from 'lucide-react';
import {
  CostOfCapitalActiveMethod,
  CostOfCapitalConfig,
  DiskontoMichaelBasis,
  DiskontoMichaelConfig,
  DiskontoMichaelCrpBasis,
  DiskontoMichaelGrowthMode,
  DiskontoMichaelWaraItem,
  ValuationProject,
} from '../../types/valuation';
import {
  Stage2CostOfCapitalResult,
  getDefaultCostOfCapitalConfig,
} from '../../tools/costOfCapitalEngine';
import {
  DEFAULT_DISKONTO_WARA_ITEMS,
  getDefaultDiskontoMichaelConfig,
} from '../../tools/diskontoMichaelEngine';
import { DISKONTO_REF_BOOKS, DISKONTO_REF_ROWS } from '../../data/diskontoMichaelData';
import { formatPct } from '../../utils/formatters';

interface Stage2DiskontoMichaelTabProps {
  project: ValuationProject;
  costOfCapital: Stage2CostOfCapitalResult;
  onChangeProject: (updater: (prev: ValuationProject) => ValuationProject) => void;
}

export const Stage2DiskontoMichaelTab: React.FC<Stage2DiskontoMichaelTabProps> = ({
  project,
  costOfCapital,
  onChangeProject,
}) => {
  const [sensitivityMetric, setSensitivityMetric] = useState<'wacc' | 'ke'>('wacc');
  const [showRefs, setShowRefs] = useState(false);

  const dm = costOfCapital.diskontoMichael;
  const biz = costOfCapital.bizvalSummary;
  const isDiskontoActive = costOfCapital.activeMethod === 'diskonto_michael';
  const dmCfg = dm.config;
  const waraItems = dmCfg.waraItems ?? DEFAULT_DISKONTO_WARA_ITEMS;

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
      };
    });
  };

  const updateDiskontoConfig = (patch: Partial<DiskontoMichaelConfig>) => {
    const nextDm: DiskontoMichaelConfig = {
      ...getDefaultDiskontoMichaelConfig(),
      ...dmCfg,
      ...patch,
    };
    updateCostConfig({ diskontoMichael: nextDm });
  };

  const setActiveMethod = (method: CostOfCapitalActiveMethod) => {
    updateCostConfig({ activeMethod: method, autoSyncToStages3And4: true });
  };

  const handleTogglePeer = (ticker: string, nextChecked: boolean) => {
    updateDiskontoConfig({
      peerOverrides: {
        ...dmCfg.peerOverrides,
        [ticker]: nextChecked,
      },
    });
  };

  const handleResetPeers = () => {
    updateDiskontoConfig({ peerOverrides: {} });
  };

  const handleUpdateWaraItem = (
    idx: number,
    patch: Partial<DiskontoMichaelWaraItem>
  ) => {
    const next = waraItems.map((item, i) => (i === idx ? { ...item, ...patch } : item));
    updateDiskontoConfig({ waraItems: next });
  };

  const handleResetDiskonto = () => {
    updateDiskontoConfig(getDefaultDiskontoMichaelConfig());
  };

  const comparisonMetrics = [
    {
      label: 'Unlevered Beta (βU)',
      bizval: biz.appliedUnleveredBeta.toFixed(2),
      dm: dm.aligned.bu.toFixed(3),
    },
    {
      label: 'Struktur Utang (D/E)',
      bizval: `${biz.appliedDebtToEquityPct.toFixed(1)}%`,
      dm: `${dm.aligned.dePct.toFixed(1)}%`,
    },
    {
      label: 'Levered Beta (βL)',
      bizval: biz.appliedLeveredBeta.toFixed(2),
      dm: dm.aligned.bl.toFixed(2),
    },
    {
      label: 'Risk-Free Rate (Rf)',
      bizval: formatPct(biz.riskFreeRatePct),
      dm: formatPct(dm.aligned.rfPct),
    },
    {
      label: 'Cost of Equity (Ke)',
      bizval: formatPct(biz.costOfEquityPct),
      dm: formatPct(dm.aligned.kePct),
    },
    {
      label: 'Cost of Debt After-Tax (Kd)',
      bizval: formatPct(biz.costOfDebtAfterTaxPct),
      dm: formatPct(dm.aligned.kdAfterTaxPct),
    },
    {
      label: 'WACC (Diskonto DCF)',
      bizval: formatPct(biz.waccPct),
      dm: formatPct(dm.aligned.waccPct),
      highlight: true,
    },
    {
      label: 'Pertumbuhan Going Concern (g)',
      bizval: formatPct(biz.suggestedTerminalGrowthPct, 1),
      dm: formatPct(dm.growthResult.pilih, 2),
    },
  ];

  const hasPeerOverrides = Object.keys(dmCfg.peerOverrides).length > 0;
  const waraOk =
    dm.waraDiffVsWaccPct !== null && Math.abs(dm.waraDiffVsWaccPct) <= 1.0;

  return (
    <div className="space-y-5">
      {/* 1. Primary Method Activation Banner (Dark Slate Surface) */}
      <section className="bg-slate-900 text-white border border-slate-800 rounded-lg p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-sky-300">
                Metodologi Diskonto Michael (Snapshot Lokal {dm.snapshotDate})
              </span>
              <span className="text-slate-400" aria-hidden="true">
                &middot;
              </span>
              <span className="text-slate-300">
                Industri: <strong className="text-white">{dm.industry.en}</strong> ({dm.industry.id})
              </span>
            </div>
            <h2 className="text-base font-semibold text-white">
              Status Metode Aktif Tahap 3 &amp; 4:{' '}
              <span className={isDiskontoActive ? 'text-emerald-300' : 'text-amber-300'}>
                {isDiskontoActive ? 'Diskonto Michael' : 'Bizval (CAPM Standar)'}
              </span>
            </h2>
            <p className="text-xs text-slate-300 max-w-3xl leading-relaxed">
              Rumus CAPM Diskonto Michael memisahkan Country Risk Premium di luar beta:{' '}
              <span className="num text-white font-medium">
                Ke = Rf + βL &times; ERP + {dmCfg.crpBasis === 'ds' ? 'DS' : 'CRP'} + SRP
              </span>
              , dengan{' '}
              <span className="num text-white font-medium">
                Rf = SUN 10Y ({dm.sunRawPct.toFixed(2)}%)
                {dmCfg.dsExcluded ? ` - DS (${dm.dsAppliedPct.toFixed(2)}%)` : ' (tanpa pengurangan DS)'}
              </span>
              . Angka Ke dan WACC disinkronkan identik ke Tahap 4 saat metode ini aktif.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              aria-pressed={isDiskontoActive}
              onClick={() =>
                setActiveMethod(isDiskontoActive ? 'bizval' : 'diskonto_michael')
              }
              className={`px-4 py-2.5 text-xs font-semibold rounded-md transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-900 focus:ring-sky-400 ${
                isDiskontoActive
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                  : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
              }`}
            >
              {isDiskontoActive
                ? 'Diskonto Michael Aktif (Klik untuk kembali ke Bizval)'
                : 'Gunakan Diskonto Michael sebagai metode aktif Tahap 3 & 4'}
            </button>
          </div>
        </div>

        {/* Key Active Numbers Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-3 border-t border-slate-800">
          <div className="p-3 rounded-md bg-slate-800/80 border border-slate-700/80">
            <div className="text-xs text-slate-300">Basis Beta Terpilih</div>
            <div className="text-sm font-semibold text-white mt-0.5">
              {dm.effectiveBasis === 'idn' ? 'Emiten BEI' : 'Damodaran EM'}
            </div>
            <div className="text-xs text-slate-400 num mt-0.5">
              βU {dm.aligned.bu.toFixed(3)} &middot; βL {dm.aligned.bl.toFixed(2)}
            </div>
          </div>
          <div className="p-3 rounded-md bg-slate-800/80 border border-slate-700/80">
            <div className="text-xs text-slate-300">Cost of Equity (Ke)</div>
            <div className="text-lg font-bold text-sky-300 num mt-0.5">
              {formatPct(dm.aligned.kePct)}
            </div>
            <div className="text-xs text-slate-400 num mt-0.5">
              Rf {dm.aligned.rfPct.toFixed(2)}% + βL&times;ERP + CRP {dm.aligned.crpPct.toFixed(2)}%
            </div>
          </div>
          <div className="p-3 rounded-md bg-slate-800/80 border border-slate-700/80">
            <div className="text-xs text-slate-300">WACC Diskonto Michael</div>
            <div className="text-lg font-bold text-emerald-300 num mt-0.5">
              {formatPct(dm.aligned.waccPct)}
            </div>
            <div className="text-xs text-slate-400 num mt-0.5">
              We {dm.aligned.wePct.toFixed(1)}% &middot; Wd {dm.aligned.wdPct.toFixed(1)}%
              {dm.isFinancialIndustry ? ' (Lembaga Keuangan: Ke)' : ''}
            </div>
          </div>
          <div className="p-3 rounded-md bg-slate-800/80 border border-slate-700/80">
            <div className="text-xs text-slate-300">Pertumbuhan (Pendek / g)</div>
            <div className="text-lg font-bold text-white num mt-0.5">
              {dm.growthResult.pendek.toFixed(1)}% / {dm.growthResult.pilih.toFixed(2)}%
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              Mode g:{' '}
              {dmCfg.growthMode === 'kons'
                ? 'Konservatif'
                : dmCfg.growthMode === 'atas'
                  ? 'Batas Atas'
                  : 'Moderat'}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Side-by-Side Comparison Card (Bizval vs Diskonto Michael) */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-blue-700 shrink-0" />
            <h3 className="text-sm font-semibold text-slate-900">
              Perbandingan Ringkas: Bizval vs Diskonto Michael (Basis T-1: {dm.referenceYear})
            </h3>
          </div>
          <span className="text-xs text-slate-600">
            Aktif di Tahap 3 &amp; 4:{' '}
            <strong className="text-slate-900">
              {isDiskontoActive ? 'Diskonto Michael' : 'Bizval'}
            </strong>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600 bg-white">
                <th className="py-2.5 px-4 font-semibold">Parameter Biaya Modal</th>
                <th className="py-2.5 px-4 font-semibold text-right">
                  Bizval {!isDiskontoActive && '(Aktif)'}
                </th>
                <th className="py-2.5 px-4 font-semibold text-right">
                  Diskonto Michael {isDiskontoActive && '(Aktif)'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {comparisonMetrics.map((row) => (
                <tr
                  key={row.label}
                  className={row.highlight ? 'bg-slate-50 font-semibold' : 'hover:bg-slate-50/60'}
                >
                  <td className="py-2.5 px-4 text-slate-800">{row.label}</td>
                  <td
                    className={`py-2.5 px-4 text-right num ${
                      !isDiskontoActive ? 'text-slate-900 font-semibold' : 'text-slate-600'
                    }`}
                  >
                    {row.bizval}
                  </td>
                  <td
                    className={`py-2.5 px-4 text-right num ${
                      isDiskontoActive ? 'text-blue-700 font-semibold' : 'text-slate-700'
                    }`}
                  >
                    {row.dm}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. Compact Parameter Controls */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-blue-700 shrink-0" />
            <h3 className="text-sm font-semibold text-slate-900">
              Pengaturan Parameter Diskonto Michael
            </h3>
          </div>
          <button
            type="button"
            onClick={handleResetDiskonto}
            className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Pengaturan Default
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <label
              htmlFor="dm-basis-select"
              className="block font-medium text-slate-700 mb-1"
            >
              Basis Industri (Beta &amp; D/E)
            </label>
            <select
              id="dm-basis-select"
              value={dmCfg.basis}
              onChange={(e) =>
                updateDiskontoConfig({ basis: e.target.value as DiskontoMichaelBasis })
              }
              className="w-full h-9 px-2.5 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
            >
              <option value="auto">
                Otomatis (Uji Kelayakan BEI, saat ini:{' '}
                {dm.effectiveBasis === 'idn' ? 'BEI' : 'Damodaran'})
              </option>
              <option value="dam">Damodaran Pasar Berkembang ({dm.damEditionYear})</option>
              <option value="idn" disabled={dm.idnSummary.n === 0}>
                Emiten Pembanding BEI ({dm.idnSummary.n} layak)
              </option>
            </select>
          </div>

          <div>
            <label
              htmlFor="dm-crp-select"
              className="block font-medium text-slate-700 mb-1"
            >
              Basis Premi Risiko Negara
            </label>
            <select
              id="dm-crp-select"
              value={dmCfg.crpBasis}
              onChange={(e) =>
                updateDiskontoConfig({ crpBasis: e.target.value as DiskontoMichaelCrpBasis })
              }
              className="w-full h-9 px-2.5 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
            >
              <option value="crp">
                Country Risk Premium Ekuitas ({dm.erpSnapshot.crp.toFixed(2)}%)
              </option>
              <option value="ds">
                Default Spread Sovereign ({dm.erpSnapshot.ds.toFixed(2)}%)
              </option>
            </select>
          </div>

          <div>
            <label
              htmlFor="dm-growth-select"
              className="block font-medium text-slate-700 mb-1"
            >
              Mode Pertumbuhan Going Concern (g)
            </label>
            <select
              id="dm-growth-select"
              value={dmCfg.growthMode}
              onChange={(e) =>
                updateDiskontoConfig({
                  growthMode: e.target.value as DiskontoMichaelGrowthMode,
                })
              }
              className="w-full h-9 px-2.5 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
            >
              <option value="kons">
                Konservatif ({dm.growthResult.kons.toFixed(2)}%)
              </option>
              <option value="mod">
                Moderat / Titik Tengah ({dm.growthResult.mod.toFixed(2)}%)
              </option>
              <option value="atas">
                Batas Atas ({dm.growthResult.atas.toFixed(2)}%)
              </option>
            </select>
          </div>

          <div>
            <label
              htmlFor="dm-srp-input"
              className="block font-medium text-slate-700 mb-1"
            >
              Specific Risk Premium / SRP (%)
            </label>
            <input
              id="dm-srp-input"
              type="number"
              step="0.25"
              min={0}
              max={15}
              value={dmCfg.srpPct}
              onChange={(e) =>
                updateDiskontoConfig({
                  srpPct: Math.max(0, Number(e.target.value) || 0),
                })
              }
              className="w-full h-9 px-2.5 num border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-xs items-center">
          <label className="inline-flex items-start gap-2.5 text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dmCfg.dsExcluded}
              onChange={(e) => updateDiskontoConfig({ dsExcluded: e.target.checked })}
              className="w-4 h-4 mt-0.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
            />
            <span>
              <strong className="text-slate-900">
                Kurangi Default Spread ({dm.erpSnapshot.ds.toFixed(2)}%) dari Yield SUN 10Y
              </strong>
              <span className="block text-slate-500 mt-0.5">
                Rf = {dm.sunRawPct.toFixed(2)}%
                {dmCfg.dsExcluded ? ` - ${dm.erpSnapshot.ds.toFixed(2)}%` : ''} ={' '}
                <strong className="num text-slate-800">{dm.aligned.rfPct.toFixed(2)}%</strong> (Damodaran
                bab 7: keluarkan risiko gagal bayar negara dari tingkat bebas risiko).
              </span>
            </span>
          </label>

          <div>
            <label
              htmlFor="dm-srp-reason"
              className="block font-medium text-slate-700 mb-1"
            >
              Alasan / Justifikasi SRP (Opsional, dicatat untuk KKPn)
            </label>
            <input
              id="dm-srp-reason"
              type="text"
              placeholder="Contoh: Risiko ketergantungan pelanggan utama atau entitas skala kecil"
              value={dmCfg.srpReason}
              onChange={(e) => updateDiskontoConfig({ srpReason: e.target.value })}
              className="w-full h-9 px-2.5 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>
      </section>

      {/* 4. Eligibility Test (Damodaran vs BEI) & BEI Peer Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* 4A. Uji Kelayakan Otomatis Damodaran vs BEI */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
            <h3 className="text-sm font-semibold text-slate-900">
              Uji Kelayakan Otomatis: Damodaran vs BEI
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Syarat otomatis BEI: minimal 5 emiten layak, sebaran kuartil βU &le; 100%, rata-rata bulan tanpa gerak &le; 10%.
            </p>
          </div>

          <div className="p-4 space-y-3 text-xs flex-1">
            <div
              className={`p-3 rounded-md border flex items-start gap-2 ${
                dm.idnEligibility.eligible
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              {dm.idnEligibility.eligible ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="font-semibold">
                  {dm.idnEligibility.eligible
                    ? 'Basis BEI lolos seluruh uji kelayakan otomatis'
                    : 'Basis BEI belum memenuhi syarat otomatis; mode Auto memakai Damodaran'}
                </div>
                {dm.idnEligibility.reasons.length > 0 && (
                  <ul className="mt-1 space-y-0.5 list-disc list-inside text-amber-800">
                    {dm.idnEligibility.reasons.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded border border-slate-200 bg-slate-50">
                <div className="text-slate-500">Emiten Layak</div>
                <div
                  className={`num text-sm font-semibold mt-0.5 ${
                    dm.idnEligibility.minPeersOk ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {dm.idnSummary.n} / &ge;5
                </div>
              </div>
              <div className="p-2.5 rounded border border-slate-200 bg-slate-50">
                <div className="text-slate-500">Sebaran Kuartil</div>
                <div
                  className={`num text-sm font-semibold mt-0.5 ${
                    dm.idnEligibility.spreadOk ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {dm.idnSummary.spread !== null
                    ? `${(dm.idnSummary.spread * 100).toFixed(0)}%`
                    : '-'}
                </div>
              </div>
              <div className="p-2.5 rounded border border-slate-200 bg-slate-50">
                <div className="text-slate-500">Rata-rata Diam</div>
                <div
                  className={`num text-sm font-semibold mt-0.5 ${
                    dm.idnEligibility.zeroMonthsOk ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {dm.idnSummary.z !== null
                    ? `${(dm.idnSummary.z * 100).toFixed(1)}%`
                    : '-'}
                </div>
              </div>
            </div>

            <table className="w-full text-left border-collapse text-xs mt-2">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 font-medium">Indikator</th>
                  <th className="py-2 font-medium text-right">Damodaran</th>
                  <th className="py-2 font-medium text-right">Emiten BEI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-2 text-slate-700">βU (Unlevered)</td>
                  <td className="py-2 text-right num font-medium text-slate-900">
                    {dm.damBu.toFixed(3)}
                  </td>
                  <td className="py-2 text-right num font-medium text-slate-900">
                    {dm.idnSummary.bu !== null ? dm.idnSummary.bu.toFixed(3) : '-'}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 text-slate-700">D/E Industri</td>
                  <td className="py-2 text-right num text-slate-800">
                    {(dm.damDe * 100).toFixed(1)}%
                  </td>
                  <td className="py-2 text-right num text-slate-800">
                    {dm.idnSummary.de !== null ? `${(dm.idnSummary.de * 100).toFixed(1)}%` : '-'}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 text-slate-700">βL (Re-levered)</td>
                  <td className="py-2 text-right num text-slate-800">
                    {dm.damRates.bl.toFixed(2)}
                  </td>
                  <td className="py-2 text-right num text-slate-800">
                    {dm.idnRates ? dm.idnRates.bl.toFixed(2) : '-'}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 text-slate-700">Cost of Equity (Ke)</td>
                  <td className="py-2 text-right num text-slate-800">
                    {formatPct(dm.damRates.ke)}
                  </td>
                  <td className="py-2 text-right num text-slate-800">
                    {dm.idnRates ? formatPct(dm.idnRates.ke) : '-'}
                  </td>
                </tr>
                <tr className="font-semibold bg-slate-50">
                  <td className="py-2 text-slate-900">WACC</td>
                  <td className="py-2 text-right num text-slate-900">
                    {formatPct(dm.isFinancialIndustry ? dm.damRates.ke : dm.damRates.wacc)}
                  </td>
                  <td className="py-2 text-right num text-slate-900">
                    {dm.idnRates
                      ? formatPct(dm.isFinancialIndustry ? dm.idnRates.ke : dm.idnRates.wacc)
                      : '-'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* 4B. Tabel Pembanding Emiten BEI */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Daftar Emiten Pembanding BEI ({dm.idnPeers.length} terdaftar)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Centang atau lepas emiten untuk menguji pengaruhnya terhadap median βU dan D/E lokal.
              </p>
            </div>
            {hasPeerOverrides && (
              <button
                type="button"
                onClick={handleResetPeers}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
              >
                Reset Pilihan Emiten
              </button>
            )}
          </div>

          {dm.idnPeers.length === 0 ? (
            <div className="p-6 text-xs text-slate-500">
              Tidak ada daftar emiten BEI terpetakan untuk industri{' '}
              <strong className="text-slate-700">{dm.industry.en}</strong>. Perhitungan memakai
              basis Damodaran pasar berkembang.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-white border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 px-3 font-medium">Pakai</th>
                    <th className="py-2 px-3 font-medium">Kode</th>
                    <th className="py-2 px-3 font-medium text-right">β Bulanan</th>
                    <th className="py-2 px-3 font-medium text-right">% Diam</th>
                    <th className="py-2 px-3 font-medium text-right">D/E</th>
                    <th className="py-2 px-3 font-medium text-right">βU</th>
                    <th className="py-2 px-3 font-medium text-right">CAGR Rev</th>
                    <th className="py-2 px-3 font-medium">Status Saringan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dm.idnPeers.map((peer) => {
                    const rejected = peer.rejectReason !== '';
                    return (
                      <tr
                        key={peer.ticker}
                        className={
                          rejected
                            ? 'bg-slate-50/70 text-slate-400'
                            : peer.on
                              ? 'hover:bg-slate-50'
                              : 'text-slate-500 hover:bg-slate-50'
                        }
                      >
                        <td className="py-2 px-3">
                          <input
                            type="checkbox"
                            aria-label={`Sertakan emiten ${peer.ticker}`}
                            disabled={rejected}
                            checked={!rejected && peer.on}
                            onChange={(e) => handleTogglePeer(peer.ticker, e.target.checked)}
                            className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 disabled:cursor-not-allowed cursor-pointer"
                          />
                        </td>
                        <td className="py-2 px-3 font-semibold num text-slate-900">
                          {peer.ticker}
                        </td>
                        <td className="py-2 px-3 text-right num">
                          {peer.beta !== null ? peer.beta.toFixed(2) : '-'}
                        </td>
                        <td className="py-2 px-3 text-right num">
                          {(peer.zeroMonthRatio * 100).toFixed(0)}%
                        </td>
                        <td className="py-2 px-3 text-right num">
                          {peer.de !== null ? peer.de.toFixed(2) : '-'}
                        </td>
                        <td className="py-2 px-3 text-right num font-medium text-slate-900">
                          {peer.unleveredBeta !== null ? peer.unleveredBeta.toFixed(3) : '-'}
                        </td>
                        <td className="py-2 px-3 text-right num">
                          {peer.revCagrPct !== null ? `${peer.revCagrPct}%` : '-'}
                        </td>
                        <td className="py-2 px-3">
                          {rejected ? (
                            <span className="text-amber-700">{peer.rejectReason}</span>
                          ) : peer.on ? (
                            <span className="text-emerald-700 font-medium">Dipakai</span>
                          ) : (
                            <span className="text-slate-500">Dilepas manual</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* 5. CAPM / WACC Breakdown & WARA Calculator */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* 5A. Tabel Komponen CAPM & WACC */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
            <h3 className="text-sm font-semibold text-slate-900">
              Rincian Komponen CAPM, WACC &amp; Pertumbuhan
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Sumber snapshot lokal: SUN ({dm.sunDateKey}), Damodaran ERP ({dm.erpDateKey}, rating{' '}
              {dm.erpSnapshot.rating}), SEKI BI ({dm.sekiDateKey}).
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 bg-white">
                  <th className="py-2 px-4 font-medium">Komponen</th>
                  <th className="py-2 px-4 font-medium text-right">Nilai</th>
                  <th className="py-2 px-4 font-medium">Sumber / Rumus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-2 px-4 text-slate-800">Yield SUN 10 Tahun (Mentah)</td>
                  <td className="py-2 px-4 text-right num">{dm.sunRawPct.toFixed(2)}%</td>
                  <td className="py-2 px-4 text-slate-500">SUN 10Y posisi {dm.sunDateKey}</td>
                </tr>
                <tr>
                  <td className="py-2 px-4 text-slate-800">Pengurangan Default Spread (DS)</td>
                  <td className="py-2 px-4 text-right num">
                    {dmCfg.dsExcluded ? `-${dm.dsAppliedPct.toFixed(2)}%` : '0.00%'}
                  </td>
                  <td className="py-2 px-4 text-slate-500">
                    Moody&apos;s {dm.erpSnapshot.rating} ({dm.erpDateKey})
                  </td>
                </tr>
                <tr className="bg-slate-50/70">
                  <td className="py-2 px-4 font-medium text-slate-900">
                    Suku Bunga Bebas Risiko Efektif (Rf)
                  </td>
                  <td className="py-2 px-4 text-right num font-semibold text-slate-900">
                    {dm.aligned.rfPct.toFixed(2)}%
                  </td>
                  <td className="py-2 px-4 text-slate-500">SUN 10Y - DS</td>
                </tr>
                <tr>
                  <td className="py-2 px-4 text-slate-800">ERP Pasar Matang (Mature Market)</td>
                  <td className="py-2 px-4 text-right num">{dm.aligned.matureErpPct.toFixed(2)}%</td>
                  <td className="py-2 px-4 text-slate-500">
                    ERP Total ({dm.erpSnapshot.erpTotal.toFixed(2)}%) - CRP ({dm.erpSnapshot.crp.toFixed(2)}%)
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-4 text-slate-800">Beta Re-levered (βL, Hamada)</td>
                  <td className="py-2 px-4 text-right num">{dm.aligned.bl.toFixed(2)}</td>
                  <td className="py-2 px-4 text-slate-500">
                    βU {dm.aligned.bu.toFixed(3)} &times; [1 + (1 - {dm.taxRatePct}%) &times;{' '}
                    {dm.aligned.deRatio.toFixed(3)}]
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-4 text-slate-800">
                    Premi Risiko Negara di Luar βL ({dmCfg.crpBasis === 'ds' ? 'DS' : 'CRP'})
                  </td>
                  <td className="py-2 px-4 text-right num">{dm.aligned.crpPct.toFixed(2)}%</td>
                  <td className="py-2 px-4 text-slate-500">Ditambahkan langsung pada Ke (tidak dikali βL)</td>
                </tr>
                <tr>
                  <td className="py-2 px-4 text-slate-800">Specific Risk Premium (SRP)</td>
                  <td className="py-2 px-4 text-right num">{dm.aligned.srpPct.toFixed(2)}%</td>
                  <td className="py-2 px-4 text-slate-500">
                    {dmCfg.srpReason.trim() || 'Opsional (input penilai)'}
                  </td>
                </tr>
                <tr className="bg-blue-50/60 font-semibold">
                  <td className="py-2.5 px-4 text-slate-900">Cost of Equity (Ke)</td>
                  <td className="py-2.5 px-4 text-right num text-blue-700">
                    {dm.aligned.kePct.toFixed(2)}%
                  </td>
                  <td className="py-2.5 px-4 text-slate-600 font-normal">
                    Rf + βL &times; ERP + CRP + SRP
                  </td>
                </tr>
                <tr>
                  <td className="py-2 px-4 text-slate-800">Cost of Debt Pre-Tax / After-Tax</td>
                  <td className="py-2 px-4 text-right num">
                    {dm.aligned.kdPreTaxPct.toFixed(2)}% / {dm.aligned.kdAfterTaxPct.toFixed(2)}%
                  </td>
                  <td className="py-2 px-4 text-slate-500">
                    SEKI Kredit Investasi IDR ({dm.sekiDateKey}), PPh {dm.taxRatePct}%
                  </td>
                </tr>
                <tr className="bg-slate-900 text-white font-semibold">
                  <td className="py-2.5 px-4">WACC (Tingkat Diskonto Aktif)</td>
                  <td className="py-2.5 px-4 text-right num text-emerald-300">
                    {dm.aligned.waccPct.toFixed(2)}%
                  </td>
                  <td className="py-2.5 px-4 text-slate-300 font-normal">
                    We {dm.aligned.wePct.toFixed(1)}% &times; Ke + Wd {dm.aligned.wdPct.toFixed(1)}% &times; Kd(at)
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* 5B. Kalkulator Singkat WARA */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-blue-700" />
                Kalkulator Singkat WARA
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Uji Weighted Average Return on Assets terhadap WACC (toleransi praktis &le; 1,00 pp).
              </p>
            </div>
          </div>

          <div className="p-4 space-y-3 text-xs flex-1">
            <div className="space-y-2">
              {waraItems.map((item, idx) => {
                const weightPct =
                  dm.waraResult && dm.waraResult.weights[idx] !== undefined
                    ? dm.waraResult.weights[idx] * 100
                    : 0;
                return (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 items-center p-2 rounded border border-slate-200 bg-slate-50/70"
                  >
                    <div className="col-span-5">
                      <input
                        type="text"
                        aria-label={`Nama kelas aset WARA ${idx + 1}`}
                        value={item.label}
                        onChange={(e) =>
                          handleUpdateWaraItem(idx, { label: e.target.value })
                        }
                        className="w-full h-8 px-2 bg-white border border-slate-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                    <div className="col-span-3">
                      <input
                        type="number"
                        step="1"
                        min={0}
                        aria-label={`Nilai atau bobot ${item.label}`}
                        value={item.value}
                        onChange={(e) =>
                          handleUpdateWaraItem(idx, {
                            value: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full h-8 px-2 bg-white border border-slate-300 rounded text-right num text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                    <div className="col-span-2">
                      <input
                        type="number"
                        step="0.25"
                        min={0}
                        aria-label={`Imbal hasil persen ${item.label}`}
                        value={item.ratePct}
                        onChange={(e) =>
                          handleUpdateWaraItem(idx, {
                            ratePct: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full h-8 px-1.5 bg-white border border-slate-300 rounded text-right num text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                    <div className="col-span-2 text-right num text-slate-600">
                      {weightPct.toFixed(0)}%
                    </div>
                  </div>
                );
              })}
              <div className="grid grid-cols-12 gap-2 px-2 text-slate-500">
                <span className="col-span-5">Kelas Aset</span>
                <span className="col-span-3 text-right">Nilai / Proporsi</span>
                <span className="col-span-2 text-right">Rate (%)</span>
                <span className="col-span-2 text-right">Bobot</span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Total WARA Tertimbang</span>
                <span className="num text-sm font-bold text-slate-900">
                  {dm.waraResult ? formatPct(dm.waraResult.totalPct) : '-'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">WACC Diskonto Michael</span>
                <span className="num text-sm font-semibold text-blue-700">
                  {formatPct(dm.aligned.waccPct)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Selisih (WARA - WACC)</span>
                <span
                  className={`num font-semibold ${
                    waraOk ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {dm.waraDiffVsWaccPct !== null
                    ? `${dm.waraDiffVsWaccPct >= 0 ? '+' : ''}${dm.waraDiffVsWaccPct.toFixed(2)} pp`
                    : '-'}
                </span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed pt-1">
                {waraOk
                  ? 'WARA selaras dengan WACC (selisih dalam batas toleransi 1,00 poin persentase).'
                  : 'Selisih WARA terhadap WACC melampaui 1,00 pp; tinjau ulang proporsi aset atau imbal hasil per kelas aset.'}
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* 6. Sensitivity Matrix: βU × Rf */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Tabel Sensitivitas βU &times; Rf
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Rentang simulasi perubahan βU (&plusmn;0,20) terhadap suku bunga bebas risiko efektif Rf (&plusmn;1,00%).
            </p>
          </div>

          <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setSensitivityMetric('wacc')}
              className={`px-3 py-1 rounded font-medium cursor-pointer transition-colors ${
                sensitivityMetric === 'wacc'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              WACC (%)
            </button>
            <button
              type="button"
              onClick={() => setSensitivityMetric('ke')}
              className={`px-3 py-1 rounded font-medium cursor-pointer transition-colors ${
                sensitivityMetric === 'ke'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Cost of Equity / Ke (%)
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-center border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
                <th className="py-2.5 px-4 text-left font-semibold">βU \ Rf (%)</th>
                {dm.sensitivity.rfValues.map((rfVal, cIdx) => (
                  <th
                    key={`rf-${cIdx}`}
                    className={`py-2.5 px-4 num font-semibold ${
                      cIdx === 2 ? 'text-blue-700 bg-blue-50/60' : ''
                    }`}
                  >
                    {rfVal.toFixed(2)}%
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dm.sensitivity.buValues.map((buVal, rIdx) => {
                const rowVals =
                  sensitivityMetric === 'wacc'
                    ? dm.sensitivity.waccMatrix[rIdx]
                    : dm.sensitivity.keMatrix[rIdx];
                return (
                  <tr key={`bu-${rIdx}`}>
                    <td
                      className={`py-2.5 px-4 text-left num font-semibold ${
                        rIdx === 2 ? 'text-blue-700 bg-blue-50/60' : 'text-slate-700 bg-slate-50/40'
                      }`}
                    >
                      βU {buVal.toFixed(2)}
                    </td>
                    {rowVals.map((val, cIdx) => {
                      const isCenter = rIdx === 2 && cIdx === 2;
                      return (
                        <td
                          key={`cell-${rIdx}-${cIdx}`}
                          className={`py-2.5 px-4 num ${
                            isCenter
                              ? 'bg-slate-900 text-white font-bold'
                              : 'text-slate-800 hover:bg-slate-50'
                          }`}
                        >
                          {val.toFixed(2)}%
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 7. Collapsible Methodology References (ref.js) */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <button
          type="button"
          onClick={() => setShowRefs((v) => !v)}
          className="w-full px-5 py-3.5 bg-slate-50 flex items-center justify-between text-left cursor-pointer hover:bg-slate-100/70 transition-colors"
        >
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-slate-600" />
            <span className="text-sm font-semibold text-slate-900">
              Rujukan Metodologi &amp; Literatur (Damodaran, Koller, Pratt, SPI 330, IVS)
            </span>
          </div>
          {showRefs ? (
            <ChevronUp className="w-4 h-4 text-slate-500" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500" />
          )}
        </button>

        {showRefs && (
          <div className="p-5 space-y-4 border-t border-slate-200">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-medium">Langkah</th>
                    <th className="py-2 pr-4 font-medium">Penerapan</th>
                    <th className="py-2 pr-4 font-medium">Rujukan</th>
                    <th className="py-2 font-medium">Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {DISKONTO_REF_ROWS.map((row) => (
                    <tr key={row.step} className="align-top">
                      <td className="py-2 pr-4 font-medium text-slate-900 whitespace-nowrap">
                        {row.step}
                      </td>
                      <td className="py-2 pr-4 text-slate-700">{row.method}</td>
                      <td className="py-2 pr-4 text-slate-600">{row.reference}</td>
                      <td className="py-2 text-slate-500">{row.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-3 border-t border-slate-200 space-y-1 text-xs text-slate-600">
              <div className="font-semibold text-slate-800">Daftar Pustaka Rujukan</div>
              <ul className="space-y-1">
                {DISKONTO_REF_BOOKS.map((book) => (
                  <li key={book.shortName}>
                    <strong className="text-slate-800">{book.shortName}:</strong> {book.citation}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
