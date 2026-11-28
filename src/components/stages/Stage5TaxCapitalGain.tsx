import React, { useState } from 'react';
import {
  ReceiptText,
  CheckCircle2,
  RotateCcw,
  Copy,
  Check,
  ArrowRight,
  Save,
  Scale,
  ChevronDown,
  ChevronUp,
  Table2,
} from 'lucide-react';
import {
  TaxCapitalGainInputs,
  TaxCapitalGainResult,
  TaxPayerCategory,
  ValuationProject,
  ValuationResult,
} from '../../types/valuation';
import { TAX_REGIMES, computeCapitalGainAndTax } from '../../tools/taxCapitalGainEngine';
import {
  BookValueBasis,
  IndividualTaxScheme,
  generateTaxMarkdownWorksheet,
} from '../../tools/taxCalculations';
import { formatIdr, formatNumber, formatPct } from '../../utils/formatters';
import { FormattedNumberInput } from '../common/FormattedNumberInput';

interface Stage5TaxCapitalGainProps {
  project: ValuationProject;
  valuation: ValuationResult;
  taxResult: TaxCapitalGainResult;
  onChangeProject: (updater: (prev: ValuationProject) => ValuationProject) => void;
  onProceedToStage6?: () => void;
}

interface SyncedSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix?: string;
  helper?: string;
  onChange: (val: number) => void;
}

const SyncedSlider: React.FC<SyncedSliderProps> = ({
  label,
  value,
  min,
  max,
  step,
  suffix = '%',
  helper,
  onChange,
}) => {
  const safeValue = Number.isFinite(value) ? value : min;
  const clampedSlider = Math.min(max, Math.max(min, safeValue));
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-medium text-slate-700">{label}</label>
        <div className="flex items-center gap-1">
          <FormattedNumberInput
            value={Number(safeValue.toFixed(2))}
            min={min}
            max={max}
            allowDecimal
            maxDecimals={2}
            onChange={(val) => onChange(Math.min(max, Math.max(min, val)))}
            className="w-20 h-7 px-2 text-right text-xs font-medium text-slate-900"
          />
          {suffix && <span className="text-xs text-slate-500 w-4">{suffix}</span>}
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={clampedSlider}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-700"
      />
      {helper && <div className="text-[11px] text-slate-500 leading-snug">{helper}</div>}
    </div>
  );
};

function formatRpPerShare(value: number): string {
  if (!Number.isFinite(value)) return 'Rp\u00A00,00';
  const sign = value < 0 ? '-' : '';
  return `${sign}Rp\u00A0${Math.abs(value).toLocaleString('id-ID', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatRpWhole(value: number): string {
  if (!Number.isFinite(value)) return 'Rp\u00A00';
  const sign = value < 0 ? '-' : '';
  return `${sign}Rp\u00A0${Math.round(Math.abs(value)).toLocaleString('id-ID')}`;
}

function getBookValueBasisLabel(basis: BookValueBasis): string {
  if (basis === 'EQUITY_BOOK_VALUE') return 'Nilai Buku Ekuitas T-1';
  if (basis === 'CUSTOM') return 'Harga Perolehan Kustom';
  return 'Nilai Nominal (Par Value)';
}

function getRegimeShortBadgeLabel(
  category: TaxPayerCategory,
  individualScheme: IndividualTaxScheme,
  isArticle31E: boolean,
  customRate?: number
): string {
  if (customRate !== undefined) return `Override Tarif Kustom (${customRate.toFixed(1)}%)`;
  if (category === 'wp_badan_non_bursa') {
    return isArticle31E
      ? 'PPh Badan Pasal 17 jo. Pasal 31E (Diskon 50%)'
      : 'PPh Badan Pasal 17 UU HPP';
  }
  if (category === 'wp_op_non_bursa') {
    if (individualScheme === 'FINAL_PP55_05') return 'Simulasi PPh Final 0,5% (PP 55/2022)';
    if (individualScheme === 'FLAT_MARGINAL') return 'PPh OP Tarif Marginal Datar';
    return 'PPh OP Pasal 17 UU HPP';
  }
  if (category === 'saham_bursa_final') return 'PPh Final Bursa Efek 0,1% (PP 14/1997)';
  return 'PPh Pasal 26 WPLN Efektif 5% (KMK 434/1999)';
}

function getTaxSubjectShortLabel(category: TaxPayerCategory): string {
  if (category === 'wp_badan_non_bursa') return 'WP Badan';
  if (category === 'wp_op_non_bursa') return 'WP Orang Pribadi';
  if (category === 'saham_bursa_final') return 'Transaksi Bursa';
  return 'WPLN (Pasal 26)';
}

export const Stage5TaxCapitalGain: React.FC<Stage5TaxCapitalGainProps> = ({
  project,
  valuation,
  taxResult,
  onChangeProject,
  onProceedToStage6,
}) => {
  const [copiedWorksheet, setCopiedWorksheet] = useState(false);
  const [copiedNarrative, setCopiedNarrative] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [showBracketsTable, setShowBracketsTable] = useState(true);

  const inp = project.stage5.inputs;
  const meta = project.metadata;
  const activeRegime = TAX_REGIMES.find((r) => r.id === inp.taxpayerCategory) ?? TAX_REGIMES[0];

  const totalIssuedShares = Math.max(0, valuation.totalIssuedShares);
  const equityBookValuePerShare = Math.max(0, Math.round(valuation.bookValuePerShare));
  const identitySharesTransferred = Math.max(0, meta.sharesOwnedOrTransferred ?? 0);
  const identityAcquisitionCost = Math.max(
    0,
    meta.acquisitionCostPerShare ?? meta.parValuePerShare ?? 0
  );

  const buildSummaryFromInputs = (
    nextInputs: TaxCapitalGainInputs,
    prevProject: ValuationProject
  ) => {
    const computed = computeCapitalGainAndTax({
      valuation,
      totalIssuedShares,
      inputs: nextInputs,
      subjekPengalihName: prevProject.metadata.taxpayerName,
      companyName: prevProject.metadata.companyName,
      metadataAcquisitionBasis: prevProject.metadata.acquisitionCostBasis,
    });
    return {
      computedAt: new Date().toISOString(),
      fairValuePerShare: computed.fairValuePerShareUsed,
      fairMarketValueTransferred: computed.fairMarketValueTransferred,
      capitalGainBasedOnFmv: computed.capitalGainBasedOnFmv,
      estimatedPphBasedOnFmv: computed.estimatedPphBasedOnFmv,
      potentialTaxUnderpayment: computed.potentialTaxUnderpayment,
      effectiveTaxRatePct: computed.effectiveTaxRatePct,
    };
  };

  const updateInputsPatch = (patch: Partial<TaxCapitalGainInputs>) => {
    onChangeProject((prev) => {
      const nextInputs: TaxCapitalGainInputs = {
        ...prev.stage5.inputs,
        ...patch,
      };
      return {
        ...prev,
        stage5: {
          inputs: nextInputs,
          lastComputedSummary: buildSummaryFromInputs(nextInputs, prev),
        },
      };
    });
  };

  const handleSaveSnapshotNow = () => {
    onChangeProject((prev) => ({
      ...prev,
      stage5: {
        inputs: prev.stage5.inputs,
        lastComputedSummary: {
          computedAt: new Date().toISOString(),
          fairValuePerShare: taxResult.fairValuePerShareUsed,
          fairMarketValueTransferred: taxResult.fairMarketValueTransferred,
          capitalGainBasedOnFmv: taxResult.capitalGainBasedOnFmv,
          estimatedPphBasedOnFmv: taxResult.estimatedPphBasedOnFmv,
          potentialTaxUnderpayment: taxResult.potentialTaxUnderpayment,
          effectiveTaxRatePct: taxResult.effectiveTaxRatePct,
        },
      },
    }));
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 2000);
  };

  const isManualOverrideFromIdentity =
    inp.sharesTransferred !== identitySharesTransferred ||
    inp.acquisitionCostPerShare !== identityAcquisitionCost ||
    inp.taxpayerCategory !== meta.taxpayerCategory;

  const handleResetShareParamsToIdentity = () => {
    const mappedBasis: BookValueBasis =
      meta.acquisitionCostBasis === 'equity_book_value'
        ? 'EQUITY_BOOK_VALUE'
        : meta.acquisitionCostBasis === 'custom'
          ? 'CUSTOM'
          : 'PAR_VALUE';
    updateInputsPatch({
      sharesTransferred: meta.sharesOwnedOrTransferred,
      acquisitionCostPerShare: meta.acquisitionCostPerShare,
      bookValueBasis: mappedBasis,
      taxpayerCategory: meta.taxpayerCategory,
    });
  };

  const handleOwnershipPctChange = (pct: number) => {
    const clampedPct = Math.min(100, Math.max(0, pct));
    const shares = Math.round((clampedPct / 100) * totalIssuedShares);
    updateInputsPatch({ sharesTransferred: shares });
  };

  const handleSelectBookValueBasis = (basis: BookValueBasis) => {
    if (basis === 'PAR_VALUE') {
      updateInputsPatch({
        bookValueBasis: 'PAR_VALUE',
        acquisitionCostPerShare: Math.max(0, meta.parValuePerShare),
      });
    } else if (basis === 'EQUITY_BOOK_VALUE') {
      updateInputsPatch({
        bookValueBasis: 'EQUITY_BOOK_VALUE',
        acquisitionCostPerShare: equityBookValuePerShare,
      });
    } else {
      updateInputsPatch({ bookValueBasis: 'CUSTOM' });
    }
  };

  const handleCopyMarkdownWorksheet = async () => {
    const md = generateTaxMarkdownWorksheet(
      taxResult.legacyTaxLiabilityResult,
      meta.companyName,
      meta.taxpayerName || 'Wajib Pajak Pengalih'
    );
    try {
      await navigator.clipboard.writeText(md);
      setCopiedWorksheet(true);
      window.setTimeout(() => setCopiedWorksheet(false), 2000);
    } catch {
      // Clipboard API unavailable in restricted iframe
    }
  };

  const handleCopyAuditNarrative = async () => {
    const text = `${taxResult.taxRegimeExplanation}\n\n${taxResult.taxAuditNarrative}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedNarrative(true);
      window.setTimeout(() => setCopiedNarrative(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const corporateRate = inp.corporateTaxRatePct ?? 22;
  const isArticle31E = Boolean(inp.isArticle31EEligible);
  const individualScheme: IndividualTaxScheme = inp.individualScheme ?? 'PROGRESIF_PASAL_17';
  const individualFlatRate = inp.individualFlatRatePct ?? 35;
  const hasCustomOverride = inp.customPphRatePct !== undefined;
  const activeBookBasis: BookValueBasis = taxResult.bookValueBasisUsed;
  const isGrossRegime =
    inp.taxpayerCategory === 'saham_bursa_final' || inp.taxpayerCategory === 'wpln_pasal_26';

  const dppAmount = isGrossRegime
    ? taxResult.fairMarketValueTransferred
    : Math.max(0, taxResult.capitalGainBasedOnFmv);
  const regimeShortLabel = getRegimeShortBadgeLabel(
    inp.taxpayerCategory,
    individualScheme,
    isArticle31E,
    inp.customPphRatePct
  );
  const taxSubjectShortLabel = getTaxSubjectShortLabel(inp.taxpayerCategory);
  const gainPctText = `${taxResult.gainPercentageBasedOnFmv >= 0 ? '+' : ''}${taxResult.gainPercentageBasedOnFmv.toFixed(1)}%`;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-slate-500">
            Tahap 5 dari 6 &middot; Tahun Penilaian T ({meta.valuationYear}) &middot; Basis SPT
            Terakhir T-1 ({meta.lastSptYear})
          </div>
          <h1 className="text-xl font-semibold text-slate-900 mt-1">
            Penghitungan Potensi Capital Gain &amp; Estimasi PPh
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-3xl">
            Membandingkan Total Nilai Buku / Dasar Perolehan dengan Total Nilai Wajar (FMV
            pasca-DLOC &amp; DLOM) dari Tahap 4 untuk menghitung Capital Gain pengalihan saham dan
            potensi PPh terutang sesuai ketentuan perpajakan yang berlaku.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyMarkdownWorksheet}
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            {copiedWorksheet ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-700" />
                KKP Tersalin
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-500" />
                Salin KKP Markdown
              </>
            )}
          </button>
        </div>
      </div>

      {/* BAGIAN 1: PARAMETER PENGALIHAN SAHAM, NILAI BUKU & REZIM PPh */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <ReceiptText className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-sm font-semibold text-slate-900">
              Bagian 1: Parameter Saham Dialihkan, Nilai Buku &amp; Rezim PPh
            </h2>
          </div>
          <div className="flex items-center gap-3 text-xs">
            {isManualOverrideFromIdentity ? (
              <button
                type="button"
                onClick={handleResetShareParamsToIdentity}
                className="font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset ke Identitas WP
              </button>
            ) : (
              <span className="text-emerald-700 font-medium whitespace-nowrap">
                Tersinkron Identitas &amp; Tahap 4
              </span>
            )}
            <span className="text-slate-300">|</span>
            <button
              type="button"
              onClick={handleSaveSnapshotNow}
              className="font-medium text-slate-700 hover:text-slate-900 inline-flex items-center gap-1 whitespace-nowrap"
            >
              {savedToast ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  Tersimpan
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5 text-slate-500" />
                  Simpan Snapshot
                </>
              )}
            </button>
          </div>
        </div>

        {/* Reference Data Strip from Identity & Stage 4 */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pb-4 border-b border-slate-100 text-xs">
          <div>
            <div className="text-[11px] text-slate-500">Saham Beredar (100%)</div>
            <div className="num font-semibold text-slate-900 mt-0.5 whitespace-nowrap">
              {formatNumber(totalIssuedShares)} Lbr
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Nilai Wajar / Lbr (Tahap 4 Post-Diskon)</div>
            <div className="num font-semibold text-blue-700 mt-0.5 whitespace-nowrap">
              {formatRpPerShare(valuation.fairValuePerShare)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Nilai Nominal / Lbr (Identitas)</div>
            <div className="num font-semibold text-slate-900 mt-0.5 whitespace-nowrap">
              {formatRpWhole(meta.parValuePerShare)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Nilai Buku Ekuitas T-1 / Lbr</div>
            <div className="num font-semibold text-slate-900 mt-0.5 whitespace-nowrap">
              {formatRpWhole(equityBookValuePerShare)}
            </div>
          </div>
        </div>

        {/* 2-Column Parameter Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left: Share Portion & Book Value Basis */}
          <div className="space-y-4">
            <SyncedSlider
              label="Porsi Saham Dialihkan (%)"
              value={taxResult.ownershipTransferredPct}
              min={0}
              max={100}
              step={0.05}
              suffix="%"
              helper={`Setara ${formatNumber(inp.sharesTransferred)} lembar dari ${formatNumber(totalIssuedShares)} lembar saham beredar.`}
              onChange={handleOwnershipPctChange}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Jumlah Saham Dialihkan (Lembar)
                </label>
                <FormattedNumberInput
                  value={inp.sharesTransferred}
                  min={0}
                  max={totalIssuedShares}
                  suffix="Lbr"
                  placeholder="Contoh: 5.250"
                  onChange={(val) => updateInputsPatch({ sharesTransferred: Math.round(val) })}
                  inputClassName="h-9 text-sm font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nilai Buku / Dasar Perolehan / Lbr
                </label>
                <FormattedNumberInput
                  value={inp.acquisitionCostPerShare}
                  min={0}
                  prefix="Rp"
                  placeholder="Contoh: 1.000.000"
                  onChange={(val) =>
                    updateInputsPatch({
                      acquisitionCostPerShare: Math.max(0, Math.round(val)),
                      bookValueBasis: 'CUSTOM',
                    })
                  }
                  inputClassName="h-9 text-sm font-semibold text-slate-900"
                />
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-700 mb-1.5">
                Basis Penentuan Nilai Buku / Dasar Perolehan
              </div>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-md">
                {(
                  [
                    { id: 'PAR_VALUE', label: 'Nilai Nominal' },
                    { id: 'EQUITY_BOOK_VALUE', label: 'Nilai Buku T-1' },
                    { id: 'CUSTOM', label: 'Kustom' },
                  ] as { id: BookValueBasis; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectBookValueBasis(opt.id)}
                    className={`py-1.5 px-2 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                      activeBookBasis === opt.id
                        ? 'bg-white text-blue-800 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Tax Subject Category & Rate Scheme */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Status Subjek Pajak / Rezim PPh ({meta.taxpayerName || 'Wajib Pajak Pengalih'})
              </label>
              <select
                value={inp.taxpayerCategory}
                onChange={(e) =>
                  updateInputsPatch({ taxpayerCategory: e.target.value as TaxPayerCategory })
                }
                className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {TAX_REGIMES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                {activeRegime.description}
              </p>
            </div>

            {/* WP Badan Options */}
            {inp.taxpayerCategory === 'wp_badan_non_bursa' && !hasCustomOverride && (
              <div className="pt-2 border-t border-slate-100 space-y-3">
                <SyncedSlider
                  label="Tarif PPh Badan Pasal 17 (%)"
                  value={corporateRate}
                  min={5}
                  max={35}
                  step={0.5}
                  suffix="%"
                  helper="Tarif umum PPh Badan sesuai UU HPP adalah 22%."
                  onChange={(val) => updateInputsPatch({ corporateTaxRatePct: val })}
                />
                <label className="flex items-start gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={isArticle31E}
                    onChange={(e) =>
                      updateInputsPatch({ isArticle31EEligible: e.target.checked })
                    }
                    className="mt-0.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                  />
                  <span className="text-xs text-slate-700 leading-snug">
                    <span className="font-medium text-slate-900">
                      Fasilitas Pasal 31E UU PPh (Diskon Tarif 50%)
                    </span>{' '}
                    &mdash; tarif efektif menjadi{' '}
                    <span className="num font-semibold text-blue-700">
                      {formatPct(corporateRate * 0.5)}
                    </span>
                  </span>
                </label>
              </div>
            )}

            {/* WP Orang Pribadi Options */}
            {inp.taxpayerCategory === 'wp_op_non_bursa' && !hasCustomOverride && (
              <div className="pt-2 border-t border-slate-100 space-y-3">
                <div>
                  <div className="text-xs font-medium text-slate-700 mb-1.5">
                    Skema Tarif WP Orang Pribadi
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-md">
                    {(
                      [
                        { id: 'PROGRESIF_PASAL_17', label: 'Progresif UU HPP' },
                        { id: 'FLAT_MARGINAL', label: 'Marginal Datar' },
                        { id: 'FINAL_PP55_05', label: 'Simulasi 0,5%' },
                      ] as { id: IndividualTaxScheme; label: string }[]
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => updateInputsPatch({ individualScheme: s.id })}
                        className={`py-1.5 px-2 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                          individualScheme === s.id
                            ? 'bg-white text-blue-800 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {individualScheme === 'FLAT_MARGINAL' && (
                  <SyncedSlider
                    label="Tarif Marginal WP OP (%)"
                    value={individualFlatRate}
                    min={5}
                    max={40}
                    step={0.5}
                    suffix="%"
                    helper="Digunakan bila penghasilan rutin tahun berjalan telah mencapai lapisan tarif tertinggi."
                    onChange={(val) => updateInputsPatch({ individualFlatRatePct: val })}
                  />
                )}

                {individualScheme === 'FINAL_PP55_05' && (
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-3 py-2 leading-snug">
                    <strong>Catatan Kepatuhan:</strong> Skema PPh Final 0,5% (PP 55/2022) bersifat
                    simulasi; capital gain pengalihan saham non-bursa pada umumnya merupakan objek
                    PPh non-final Pasal 4 ayat (1) huruf d UU PPh.
                  </p>
                )}
              </div>
            )}

            {/* Optional Custom Tax Rate Override */}
            <div className="pt-2 border-t border-slate-100 space-y-2.5">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={hasCustomOverride}
                  onChange={(e) =>
                    updateInputsPatch({
                      customPphRatePct: e.target.checked
                        ? Number(taxResult.effectiveTaxRatePct.toFixed(2)) || 22
                        : undefined,
                    })
                  }
                  className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                <span className="text-xs font-medium text-slate-700">
                  Override Tarif PPh Kustom (%)
                </span>
              </label>

              {hasCustomOverride && (
                <SyncedSlider
                  label="Tarif PPh Override (%)"
                  value={inp.customPphRatePct ?? 22}
                  min={0}
                  max={40}
                  step={0.1}
                  suffix="%"
                  helper={`Diterapkan atas ${
                    isGrossRegime ? 'nilai bruto FMV pengalihan' : 'capital gain neto'
                  }.`}
                  onChange={(val) => updateInputsPatch({ customPphRatePct: val })}
                />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* BAGIAN 2: TABEL PERBANDINGAN NILAI & KALKULASI CAPITAL GAIN (POLA BIZ2VAL) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Table2 className="w-4 h-4 text-blue-700 shrink-0" />
            <h2 className="text-sm font-semibold text-slate-900">
              Bagian 2: Tabel Perbandingan Nilai &amp; Kalkulasi Capital Gain
            </h2>
          </div>
          <div className="text-xs text-slate-500 num whitespace-nowrap">
            Porsi: <span className="font-medium text-slate-800">{formatNumber(inp.sharesTransferred)} Lbr</span>{' '}
            ({formatPct(taxResult.ownershipTransferredPct, 2)})
          </div>
        </div>

        {/* 4 Headline KPI Cards (Biz2Val Pattern) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* Card 1: Total Nilai Buku */}
          <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600">Total Nilai Buku</span>
              <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap">
                Historis
              </span>
            </div>
            <div className="num text-lg font-bold text-slate-900 mt-2.5 whitespace-nowrap">
              {formatRpWhole(taxResult.totalAcquisitionCost)}
            </div>
            <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
              <span className="text-slate-500">Nilai per Lembar:</span>
              <span className="num font-semibold text-slate-800 whitespace-nowrap">
                {formatRpPerShare(taxResult.acquisitionCostPerShareUsed)}
              </span>
            </div>
          </div>

          {/* Card 2: Total Nilai Wajar (FMV) */}
          <div className="bg-blue-50/35 border border-blue-200 rounded-lg p-4 flex flex-col justify-between min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-blue-900">Total Nilai Wajar (FMV)</span>
              <span className="text-[11px] font-medium text-blue-700 whitespace-nowrap">
                Post-DLOC &amp; DLOM
              </span>
            </div>
            <div className="num text-lg font-bold text-blue-700 mt-2.5 whitespace-nowrap">
              {formatRpWhole(taxResult.fairMarketValueTransferred)}
            </div>
            <div className="mt-3 pt-2.5 border-t border-blue-100 flex items-center justify-between gap-2 text-[11px]">
              <span className="text-slate-600">Nilai per Lembar:</span>
              <span className="num font-semibold text-blue-800 whitespace-nowrap">
                {formatRpPerShare(taxResult.fairValuePerShareUsed)}
              </span>
            </div>
          </div>

          {/* Card 3: Capital Gain (Objek Pajak) */}
          <div
            className={`rounded-lg p-4 flex flex-col justify-between border min-w-0 ${
              taxResult.isGainBasedOnFmv
                ? 'bg-emerald-50/35 border-emerald-200'
                : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`text-xs font-medium ${
                  taxResult.isGainBasedOnFmv ? 'text-emerald-900' : 'text-slate-700'
                }`}
              >
                {taxResult.isGainBasedOnFmv
                  ? 'Capital Gain (Objek Pajak)'
                  : 'Selisih Nilai (Loss / Impas)'}
              </span>
              <span
                className={`text-[11px] num font-semibold whitespace-nowrap ${
                  taxResult.isGainBasedOnFmv ? 'text-emerald-700' : 'text-slate-500'
                }`}
              >
                {gainPctText}
              </span>
            </div>
            <div
              className={`num text-lg font-bold mt-2.5 whitespace-nowrap ${
                taxResult.isGainBasedOnFmv ? 'text-emerald-700' : 'text-slate-700'
              }`}
            >
              {formatRpWhole(taxResult.capitalGainBasedOnFmv)}
            </div>
            <div
              className={`mt-3 pt-2.5 border-t flex items-center justify-between gap-2 text-[11px] ${
                taxResult.isGainBasedOnFmv ? 'border-emerald-100' : 'border-slate-200'
              }`}
            >
              <span className="text-slate-600">Selisih per Lembar:</span>
              <span
                className={`num font-semibold whitespace-nowrap ${
                  taxResult.isGainBasedOnFmv ? 'text-emerald-800' : 'text-slate-700'
                }`}
              >
                {formatRpPerShare(taxResult.gainPerShareBasedOnFmv)}
              </span>
            </div>
          </div>

          {/* Card 4: Potensi PPh Terutang */}
          <div
            className={`rounded-lg p-4 flex flex-col justify-between border min-w-0 ${
              taxResult.estimatedPphBasedOnFmv > 0
                ? 'bg-rose-50/40 border-rose-200'
                : 'bg-emerald-50/35 border-emerald-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`text-xs font-medium ${
                  taxResult.estimatedPphBasedOnFmv > 0 ? 'text-rose-900' : 'text-emerald-900'
                }`}
              >
                Potensi PPh Terutang
              </span>
              <span
                className={`text-[11px] num font-semibold whitespace-nowrap ${
                  taxResult.estimatedPphBasedOnFmv > 0 ? 'text-rose-700' : 'text-emerald-700'
                }`}
              >
                Efektif {formatPct(taxResult.effectiveTaxRatePct, 2)}
              </span>
            </div>
            <div
              className={`num text-lg font-bold mt-2.5 whitespace-nowrap ${
                taxResult.estimatedPphBasedOnFmv > 0 ? 'text-rose-700' : 'text-emerald-700'
              }`}
            >
              {formatRpWhole(taxResult.estimatedPphBasedOnFmv)}
            </div>
            <div
              className={`mt-3 pt-2.5 border-t flex items-center justify-between gap-2 text-[11px] ${
                taxResult.estimatedPphBasedOnFmv ? 'border-rose-100' : 'border-emerald-100'
              }`}
            >
              <span className="text-slate-600">Status Subjek:</span>
              <span
                className={`font-semibold whitespace-nowrap ${
                  taxResult.estimatedPphBasedOnFmv > 0 ? 'text-rose-800' : 'text-emerald-800'
                }`}
              >
                {taxSubjectShortLabel}
              </span>
            </div>
          </div>
        </div>

        {/* Biz2Val 3-Row Comparison Table: Nilai Buku vs Nilai Wajar (FMV) vs Capital Gain */}
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-3 px-4 font-semibold">Komponen Perbandingan</th>
                  <th className="py-3 px-4 font-semibold">Dasar &amp; Formula Penentuan</th>
                  <th className="py-3 px-4 text-right font-semibold whitespace-nowrap">
                    Nilai / Lembar (Rp)
                  </th>
                  <th className="py-3 px-4 text-right font-semibold whitespace-nowrap">
                    Total Nominal Transaksi (Rp)
                  </th>
                  <th className="py-3 px-4 text-right font-semibold whitespace-nowrap">
                    Status Perpajakan
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                <tr>
                  <td className="py-3.5 px-4 font-semibold text-slate-900">
                    1. Total Nilai Berdasarkan Nilai Buku
                  </td>
                  <td className="py-3.5 px-4 text-slate-600">
                    Jumlah Saham Dialihkan &times; {getBookValueBasisLabel(activeBookBasis)} per
                    Lembar
                  </td>
                  <td className="py-3.5 px-4 text-right num text-slate-800 whitespace-nowrap">
                    {formatRpPerShare(taxResult.acquisitionCostPerShareUsed)}
                  </td>
                  <td className="py-3.5 px-4 text-right num font-semibold text-slate-900 whitespace-nowrap">
                    {formatRpWhole(taxResult.totalAcquisitionCost)}
                  </td>
                  <td className="py-3.5 px-4 text-right text-slate-600 whitespace-nowrap">
                    Harga Perolehan Tercatat
                  </td>
                </tr>

                <tr className="bg-blue-50/20">
                  <td className="py-3.5 px-4 font-semibold text-blue-900">
                    2. Total Nilai Berdasarkan Nilai Wajar (FMV)
                  </td>
                  <td className="py-3.5 px-4 text-slate-600">
                    Jumlah Saham Dialihkan &times; Nilai Wajar per Lembar (Post DLOC &amp; DLOM)
                  </td>
                  <td className="py-3.5 px-4 text-right num font-medium text-blue-700 whitespace-nowrap">
                    {formatRpPerShare(taxResult.fairValuePerShareUsed)}
                  </td>
                  <td className="py-3.5 px-4 text-right num font-bold text-blue-700 whitespace-nowrap">
                    {formatRpWhole(taxResult.fairMarketValueTransferred)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-medium text-blue-700 whitespace-nowrap">
                    Nilai Pasar Wajar (Arm&apos;s Length)
                  </td>
                </tr>

                <tr
                  className={
                    taxResult.isGainBasedOnFmv ? 'bg-emerald-50/40' : 'bg-slate-50/80'
                  }
                >
                  <td
                    className={`py-3.5 px-4 font-semibold ${
                      taxResult.isGainBasedOnFmv ? 'text-emerald-900' : 'text-slate-900'
                    }`}
                  >
                    3. Selisih / Keuntungan Pengalihan Saham (Capital Gain)
                  </td>
                  <td className="py-3.5 px-4 text-slate-700">
                    Total Nilai Wajar (FMV) &minus; Total Nilai Buku
                  </td>
                  <td
                    className={`py-3.5 px-4 text-right num font-semibold whitespace-nowrap ${
                      taxResult.isGainBasedOnFmv ? 'text-emerald-700' : 'text-slate-700'
                    }`}
                  >
                    {formatRpPerShare(taxResult.gainPerShareBasedOnFmv)}
                  </td>
                  <td
                    className={`py-3.5 px-4 text-right num font-bold whitespace-nowrap ${
                      taxResult.isGainBasedOnFmv ? 'text-emerald-700' : 'text-slate-700'
                    }`}
                  >
                    {formatRpWhole(taxResult.capitalGainBasedOnFmv)}
                  </td>
                  <td
                    className={`py-3.5 px-4 text-right font-semibold whitespace-nowrap ${
                      taxResult.isGainBasedOnFmv ? 'text-emerald-700' : 'text-slate-600'
                    }`}
                  >
                    {taxResult.isGainBasedOnFmv
                      ? 'Penghasilan Kena Pajak (Gain)'
                      : 'Capital Loss / Impas'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* BAGIAN 3: RINCIAN MEKANISME PENGENAAN PAJAK PENGHASILAN (PPh) */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-rose-700 shrink-0" />
            <h2 className="text-sm font-semibold text-slate-900">
              Bagian 3: Rincian Mekanisme Pengenaan Pajak Penghasilan (PPh)
            </h2>
          </div>
          <div className="text-xs text-slate-600">
            Rezim: <span className="font-semibold text-slate-900">{regimeShortLabel}</span>
          </div>
        </div>

        {/* Landasan Ketentuan Perpajakan */}
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>Landasan Ketentuan Perpajakan</span>
          </div>
          <p className="text-xs text-slate-700 leading-relaxed">
            {taxResult.taxRegimeExplanation}
          </p>
          <p className="text-[11px] text-slate-500 leading-relaxed">
            Dasar hukum: {taxResult.taxRuleReference}
          </p>
        </div>

        {/* 3-Row Tax Mechanism Table (Dark Header Matching Biz2Val) */}
        <div className="border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-900 text-white">
                  <th className="py-2.5 px-4 font-semibold w-64">Uraian</th>
                  <th className="py-2.5 px-4 font-semibold">Keterangan</th>
                  <th className="py-2.5 px-4 text-right font-semibold whitespace-nowrap w-48">
                    Nilai (Rp)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                <tr>
                  <td className="py-3.5 px-4 font-semibold text-slate-900 align-top">
                    1. Dasar Pengenaan Pajak ({isGrossRegime ? 'Nilai Bruto FMV' : 'Capital Gain'})
                  </td>
                  <td className="py-3.5 px-4 text-slate-700 leading-relaxed align-top">
                    {isGrossRegime
                      ? `Nilai bruto pengalihan ${formatNumber(inp.sharesTransferred)} lembar saham (${formatPct(taxResult.ownershipTransferredPct, 2)}) ${meta.companyName} oleh ${taxSubjectShortLabel} (${meta.taxpayerName || 'Wajib Pajak'}).`
                      : `Keuntungan pengalihan ${formatNumber(inp.sharesTransferred)} lembar saham (${formatPct(taxResult.ownershipTransferredPct, 2)}) ${meta.companyName} untuk ${taxSubjectShortLabel} (${meta.taxpayerName || 'Wajib Pajak'}).`}
                  </td>
                  <td className="py-3.5 px-4 text-right num font-semibold text-slate-900 whitespace-nowrap align-top">
                    {formatRpWhole(dppAmount)}
                  </td>
                </tr>

                <tr>
                  <td className="py-3.5 px-4 font-semibold text-slate-900 align-top">
                    2. Tarif PPh
                  </td>
                  <td className="py-3.5 px-4 text-slate-800 space-y-2 align-top">
                    <div className="font-semibold text-slate-900">
                      {regimeShortLabel} (Tarif Efektif: {formatPct(taxResult.effectiveTaxRatePct, 2)})
                    </div>
                    {taxResult.bracketsProgressionFmv.length > 0 ? (
                      <ul className="space-y-1 text-[11px] text-slate-600 list-disc pl-4">
                        {taxResult.bracketsProgressionFmv.map((b) => (
                          <li key={b.bracketNumber} className="num">
                            {b.label} ({b.ratePct}% &times; {formatNumber(Math.round(b.taxableInBracket))}) ={' '}
                            <strong className="text-slate-900">
                              {formatNumber(Math.round(b.taxAmountInBracket))}
                            </strong>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className="text-[11px] text-slate-600 leading-relaxed">
                        {taxResult.taxRegimeExplanation}
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right num font-semibold text-amber-700 whitespace-nowrap align-top">
                    {formatPct(taxResult.effectiveTaxRatePct, 2)}
                  </td>
                </tr>

                <tr className="bg-slate-50">
                  <td className="py-3.5 px-4 font-bold text-slate-900">3. PPh Terutang</td>
                  <td className="py-3.5 px-4 font-semibold text-slate-900">
                    Total Potensi PPh Terutang atas{' '}
                    {isGrossRegime ? 'Nilai Bruto Pengalihan Saham' : 'Capital Gain'}
                  </td>
                  <td
                    className={`py-3.5 px-4 text-right num text-sm font-bold whitespace-nowrap ${
                      taxResult.estimatedPphBasedOnFmv > 0 ? 'text-rose-700' : 'text-emerald-700'
                    }`}
                  >
                    {formatRpWhole(taxResult.estimatedPphBasedOnFmv)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Tabel Alokasi Lapisan Tarif Progresif (UU HPP No. 7/2021) */}
        {taxResult.bracketsProgressionFmv.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowBracketsTable((prev) => !prev)}
                className="text-xs font-semibold text-amber-800 hover:text-amber-900 inline-flex items-center gap-1.5"
              >
                <span>Tabel Alokasi Lapisan Tarif Progresif (UU HPP No. 7/2021)</span>
                {showBracketsTable ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
              <span className="text-[11px] text-slate-500 num">
                Total Lapisan Terpakai: {taxResult.bracketsProgressionFmv.length} dari 5
              </span>
            </div>

            {showBracketsTable && (
              <div className="border border-amber-200 rounded-lg overflow-hidden bg-amber-50/20">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-amber-50 border-b border-amber-200 text-amber-950">
                        <th className="py-2.5 px-4 font-semibold">Lapisan Tarif</th>
                        <th className="py-2.5 px-4 font-semibold">Batas Bracket</th>
                        <th className="py-2.5 px-4 text-center font-semibold whitespace-nowrap">
                          Tarif (%)
                        </th>
                        <th className="py-2.5 px-4 text-right font-semibold whitespace-nowrap">
                          Penghasilan Kena Pajak (Rp)
                        </th>
                        <th className="py-2.5 px-4 text-right font-semibold whitespace-nowrap">
                          Potensi PPh Terutang (Rp)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-amber-100 bg-white">
                      {taxResult.bracketsProgressionFmv.map((b) => (
                        <tr key={b.bracketNumber}>
                          <td className="py-2.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                            {b.label}
                          </td>
                          <td className="py-2.5 px-4 text-slate-600">{b.description}</td>
                          <td className="py-2.5 px-4 text-center num font-semibold text-amber-700">
                            {b.ratePct}%
                          </td>
                          <td className="py-2.5 px-4 text-right num text-slate-800 whitespace-nowrap">
                            {formatNumber(Math.round(b.taxableInBracket))}
                          </td>
                          <td className="py-2.5 px-4 text-right num font-semibold text-slate-900 whitespace-nowrap">
                            {formatNumber(Math.round(b.taxAmountInBracket))}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-amber-50/60 font-bold text-slate-900">
                        <td colSpan={2} className="py-2.5 px-4">
                          Total PPh Progresif Terutang
                        </td>
                        <td className="py-2.5 px-4 text-center num text-amber-800">
                          {formatPct(taxResult.effectiveTaxRatePct, 2)}
                        </td>
                        <td className="py-2.5 px-4 text-right num whitespace-nowrap">
                          {formatNumber(Math.round(Math.max(0, taxResult.capitalGainBasedOnFmv)))}
                        </td>
                        <td className="py-2.5 px-4 text-right num text-rose-700 whitespace-nowrap">
                          {formatNumber(Math.round(taxResult.estimatedPphBasedOnFmv))}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Narasi Audit Trail Perpajakan */}
        <div className="pt-3 border-t border-slate-200 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800">
              Catatan Kepatuhan &amp; Audit Trail Perpajakan
            </span>
            <button
              type="button"
              onClick={handleCopyAuditNarrative}
              className="text-[11px] font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 whitespace-nowrap"
            >
              {copiedNarrative ? (
                <>
                  <Check className="w-3 h-3 text-emerald-700" />
                  Narasi Tersalin
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  Salin Narasi Audit
                </>
              )}
            </button>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200 rounded-md p-3">
            {taxResult.taxAuditNarrative}
          </p>
        </div>
      </section>

      {/* Sequential Footer to Stage 6 */}
      {onProceedToStage6 && (
        <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-slate-600 leading-relaxed">
            <span className="font-semibold text-slate-900">
              Siap diteruskan ke Tahap 6 (Draf Laporan Penilaian):
            </span>{' '}
            Capital Gain{' '}
            <span className="num font-semibold text-emerald-700">
              {formatIdr(taxResult.capitalGainBasedOnFmv, true)}
            </span>{' '}
            dan estimasi Potensi PPh Terutang{' '}
            <span className="num font-semibold text-rose-700">
              {formatIdr(taxResult.estimatedPphBasedOnFmv, true)}
            </span>{' '}
            (tarif efektif <span className="num font-medium">{formatPct(taxResult.effectiveTaxRatePct, 2)}</span>)
            otomatis masuk ke Bab VI Draf Laporan.
          </div>
          <button
            type="button"
            onClick={onProceedToStage6}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            Lanjut ke Tahap 6 (Draf Laporan)
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
