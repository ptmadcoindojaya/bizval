import {
  ShareAcquisitionCostBasis,
  TaxCapitalGainInputs,
  TaxCapitalGainResult,
  TaxPayerCategory,
  ValuationResult,
} from '../types/valuation';
import {
  BookValueBasis,
  IndividualTaxScheme,
  TaxBracketProgression,
  TaxSubjectType,
  calculateTaxLiability,
  computeIndividualProgressiveBrackets,
  detectDefaultTaxSubjectType,
} from './taxCalculations';

export interface TaxRegimeInfo {
  id: TaxPayerCategory;
  label: string;
  ruleReference: string;
  description: string;
}

export const TAX_REGIMES: TaxRegimeInfo[] = [
  {
    id: 'wp_badan_non_bursa',
    label: 'WP Badan Dalam Negeri — Saham Non-Bursa (PPh Pasal 17 / 31E)',
    ruleReference:
      'Pasal 4 ayat (1) huruf d & Pasal 17 ayat (1) huruf b UU PPh jo. UU HPP No. 7/2021 (Tarif Umum 22% / Fasilitas Pasal 31E)',
    description:
      'Keuntungan karena pengalihan saham merupakan objek PPh non-final yang digabungkan dalam Penghasilan Kena Pajak Badan (22%, atau 11% bila memenuhi fasilitas Pasal 31E).',
  },
  {
    id: 'wp_op_non_bursa',
    label: 'WP Orang Pribadi Dalam Negeri — Saham Non-Bursa (Progresif UU HPP / Alternatif)',
    ruleReference:
      'Pasal 17 ayat (1) huruf a UU PPh jo. UU HPP No. 7/2021 (Tarif Progresif 5%–35% atas Capital Gain Neto)',
    description:
      'Keuntungan pengalihan saham perusahaan tertutup oleh WP OP dikenai tarif progresif 5 lapisan UU HPP (atau simulasi PP 55/2022 0,5% / tarif marginal datar).',
  },
  {
    id: 'saham_bursa_final',
    label: 'Penjualan Saham di Bursa Efek — PPh Final 0,1%',
    ruleReference:
      'PP No. 14 Tahun 1997 (PPh Final 0,1% dari Jumlah Bruto Nilai Transaksi Penjualan)',
    description:
      'Khusus transaksi saham di Bursa Efek Indonesia; dikenakan tarif final 0,1% dari nilai bruto transaksi (belum termasuk tambahan 0,5% saham pendiri jika berlaku).',
  },
  {
    id: 'wpln_pasal_26',
    label: 'Wajib Pajak Luar Negeri — Saham Non-Bursa (PPh Pasal 26)',
    ruleReference:
      'Pasal 26 ayat (2) UU PPh jo. KMK 434/KMK.04/1999 (Tarif Efektif 5% = 20% × 25% Harga Jual Bruto)',
    description:
      'Pengalihan saham perusahaan tertutup Indonesia oleh WPLN (tanpa pembebasan P3B/tax treaty) dikenai PPh Pasal 26 efektif 5% dari harga jual bruto.',
  },
];

function mapMetadataBasisToBookValueBasis(basis?: ShareAcquisitionCostBasis): BookValueBasis {
  if (basis === 'equity_book_value') return 'EQUITY_BOOK_VALUE';
  if (basis === 'custom') return 'CUSTOM';
  return 'PAR_VALUE';
}

function computeTaxByCategory(params: {
  category: TaxPayerCategory;
  grossProceeds: number;
  netCapitalGain: number;
  corporateTaxRatePct: number;
  isArticle31EEligible: boolean;
  individualScheme: IndividualTaxScheme;
  individualFlatRatePct: number;
  customRatePct?: number;
}): {
  taxAmount: number;
  effectiveRatePct: number;
  ruleRef: string;
  regimeExplanation: string;
  brackets: TaxBracketProgression[];
} {
  const {
    category,
    grossProceeds,
    netCapitalGain,
    corporateTaxRatePct,
    isArticle31EEligible,
    individualScheme,
    individualFlatRatePct,
    customRatePct,
  } = params;

  const regime = TAX_REGIMES.find((r) => r.id === category) ?? TAX_REGIMES[0];
  const isGrossBased = category === 'saham_bursa_final' || category === 'wpln_pasal_26';

  if (customRatePct !== undefined && Number.isFinite(customRatePct) && customRatePct >= 0) {
    const base = isGrossBased ? Math.max(0, grossProceeds) : Math.max(0, netCapitalGain);
    const taxAmount = base * (customRatePct / 100);
    return {
      taxAmount,
      effectiveRatePct: base > 0 ? customRatePct : 0,
      ruleRef: `${regime.ruleReference} (Override Tarif Kustom ${customRatePct.toFixed(2)}%)`,
      regimeExplanation: `Menggunakan override tarif PPh kustom sebesar ${customRatePct.toFixed(2)}% atas ${isGrossBased ? 'nilai bruto pengalihan' : 'capital gain neto'}.`,
      brackets: [],
    };
  }

  switch (category) {
    case 'wp_badan_non_bursa': {
      const taxable = Math.max(0, netCapitalGain);
      if (taxable <= 0) {
        return {
          taxAmount: 0,
          effectiveRatePct: 0,
          ruleRef: regime.ruleReference,
          regimeExplanation:
            'Tidak timbul potensi PPh terutang karena Nilai Wajar pengalihan tidak melebihi dasar perolehan/nilai buku dan biaya transaksi (Capital Loss / Impas).',
          brackets: [],
        };
      }
      const appliedRate = isArticle31EEligible ? corporateTaxRatePct * 0.5 : corporateTaxRatePct;
      const taxAmount = taxable * (appliedRate / 100);
      return {
        taxAmount,
        effectiveRatePct: appliedRate,
        ruleRef: isArticle31EEligible
          ? `${regime.ruleReference} — Fasilitas Pasal 31E (Diskon 50% → ${appliedRate.toFixed(1)}%)`
          : regime.ruleReference,
        regimeExplanation: isArticle31EEligible
          ? `Keuntungan pengalihan saham dikenakan PPh Badan dengan fasilitas Pasal 31E UU PPh (pengurangan tarif 50% dari ${corporateTaxRatePct.toFixed(1)}% menjadi ${appliedRate.toFixed(1)}%).`
          : `Keuntungan pengalihan saham diperhitungkan sebagai Penghasilan Kena Pajak Badan dengan tarif PPh Badan sebesar ${appliedRate.toFixed(1)}% sesuai Pasal 17 ayat (1) huruf b UU PPh jo. UU HPP No. 7/2021.`,
        brackets: [],
      };
    }
    case 'wp_op_non_bursa': {
      const taxable = Math.max(0, netCapitalGain);
      if (taxable <= 0) {
        return {
          taxAmount: 0,
          effectiveRatePct: 0,
          ruleRef: regime.ruleReference,
          regimeExplanation:
            'Tidak timbul potensi PPh terutang karena tidak terdapat keuntungan neto (Capital Loss / Impas).',
          brackets: [],
        };
      }
      if (individualScheme === 'FINAL_PP55_05') {
        return {
          taxAmount: taxable * 0.005,
          effectiveRatePct: 0.5,
          ruleRef: 'Simulasi PPh Final 0,5% (Referensi PP Nomor 55 Tahun 2022)',
          regimeExplanation:
            'Simulasi menggunakan tarif PPh Final 0,5% (PP 55/2022). Pastikan kelayakan objek karena pengalihan saham non-bursa pada umumnya merupakan objek PPh non-final Pasal 4 ayat (1) huruf d UU PPh.',
          brackets: [],
        };
      }
      if (individualScheme === 'FLAT_MARGINAL') {
        return {
          taxAmount: taxable * (individualFlatRatePct / 100),
          effectiveRatePct: individualFlatRatePct,
          ruleRef: `Pasal 17 ayat (1) huruf a UU PPh — Simulasi Tarif Marginal Datar (${individualFlatRatePct.toFixed(1)}%)`,
          regimeExplanation: `Keuntungan pengalihan saham diestimasi menggunakan tarif marginal WP Orang Pribadi sebesar ${individualFlatRatePct.toFixed(1)}% (dengan asumsi penghasilan neto tahun berjalan telah berada pada lapisan tarif tersebut).`,
          brackets: [],
        };
      }
      const prog = computeIndividualProgressiveBrackets(taxable);
      return {
        taxAmount: prog.totalTax,
        effectiveRatePct: prog.effectiveRatePct,
        ruleRef: regime.ruleReference,
        regimeExplanation: `Keuntungan pengalihan saham dihitung bertingkat mengikuti 5 lapisan tarif progresif Pasal 17 ayat (1) huruf a UU PPh jo. UU HPP No. 7/2021, menghasilkan tarif efektif rata-rata ${prog.effectiveRatePct.toFixed(2)}%.`,
        brackets: prog.brackets,
      };
    }
    case 'saham_bursa_final': {
      const base = Math.max(0, grossProceeds);
      return {
        taxAmount: base * 0.001,
        effectiveRatePct: 0.1,
        ruleRef: regime.ruleReference,
        regimeExplanation:
          'Pengalihan saham emiten di Bursa Efek dikenai PPh Final 0,1% dari nilai bruto transaksi sesuai PP Nomor 14 Tahun 1997.',
        brackets: [],
      };
    }
    case 'wpln_pasal_26': {
      const base = Math.max(0, grossProceeds);
      return {
        taxAmount: base * 0.05,
        effectiveRatePct: 5.0,
        ruleRef: regime.ruleReference,
        regimeExplanation:
          'Pengalihan saham perusahaan tertutup oleh Wajib Pajak Luar Negeri (tanpa pembebasan P3B) dikenai PPh Pasal 26 sebesar 20% × perkiraan penghasilan neto 25% = efektif 5,0% dari harga jual bruto (KMK 434/KMK.04/1999).',
        brackets: [],
      };
    }
  }
}

export function computeCapitalGainAndTax(params: {
  valuation: ValuationResult;
  totalIssuedShares: number;
  inputs: TaxCapitalGainInputs;
  subjekPengalihName?: string;
  companyName?: string;
  metadataAcquisitionBasis?: ShareAcquisitionCostBasis;
}): TaxCapitalGainResult {
  const {
    valuation,
    totalIssuedShares,
    inputs,
    subjekPengalihName = 'Wajib Pajak Pengalih',
    companyName = 'Objek Penilaian',
    metadataAcquisitionBasis,
  } = params;

  const safeTotalShares = Math.max(1, totalIssuedShares);
  const sharesTransferred = Math.max(0, Math.min(safeTotalShares, inputs.sharesTransferred));
  const ownershipTransferredPct = (sharesTransferred / safeTotalShares) * 100;

  const fairValuePerShareUsed = Math.max(0, valuation.fairValuePerShare);
  const acquisitionCostPerShareUsed = Math.max(0, inputs.acquisitionCostPerShare);
  const reportedPricePerShareUsed = Math.max(0, inputs.reportedTransactionPricePerShare);

  const fairMarketValueTransferred = sharesTransferred * fairValuePerShareUsed;
  const reportedTransactionValue = sharesTransferred * reportedPricePerShareUsed;
  const valuationGapAmount = fairMarketValueTransferred - reportedTransactionValue;
  const valuationGapPerShare = fairValuePerShareUsed - reportedPricePerShareUsed;
  const valuationGapPct =
    reportedTransactionValue > 0 ? (valuationGapAmount / reportedTransactionValue) * 100 : 0;

  const totalAcquisitionCost = sharesTransferred * acquisitionCostPerShareUsed;

  // Sesuai pola deterministik Biz2Val (taxCalculations.ts):
  // Capital Gain = Total Nilai Wajar (FMV post-DLOC & DLOM) − Total Nilai Buku / Dasar Perolehan
  const capitalGainReported = reportedTransactionValue - totalAcquisitionCost;
  const capitalGainBasedOnFmv = fairMarketValueTransferred - totalAcquisitionCost;

  const gainPerShareBasedOnFmv =
    sharesTransferred > 0 ? fairValuePerShareUsed - acquisitionCostPerShareUsed : 0;
  const gainPerShareReported =
    sharesTransferred > 0 ? reportedPricePerShareUsed - acquisitionCostPerShareUsed : 0;
  const gainPercentageBasedOnFmv =
    totalAcquisitionCost > 0 ? (capitalGainBasedOnFmv / totalAcquisitionCost) * 100 : 0;

  const corporateTaxRatePct = inputs.corporateTaxRatePct ?? 22;
  const isArticle31EEligible = Boolean(inputs.isArticle31EEligible);
  const individualScheme: IndividualTaxScheme = inputs.individualScheme ?? 'PROGRESIF_PASAL_17';
  const individualFlatRatePct = inputs.individualFlatRatePct ?? 35;

  const taxSubjectType: TaxSubjectType =
    inputs.taxpayerCategory === 'wp_op_non_bursa'
      ? 'ORANG_PRIBADI'
      : inputs.taxpayerCategory === 'wp_badan_non_bursa'
        ? 'BADAN'
        : detectDefaultTaxSubjectType(subjekPengalihName);

  const bookValueBasisUsed: BookValueBasis =
    inputs.bookValueBasis ?? mapMetadataBasisToBookValueBasis(metadataAcquisitionBasis);

  const taxReported = computeTaxByCategory({
    category: inputs.taxpayerCategory,
    grossProceeds: reportedTransactionValue,
    netCapitalGain: capitalGainReported,
    corporateTaxRatePct,
    isArticle31EEligible,
    individualScheme,
    individualFlatRatePct,
    customRatePct: inputs.customPphRatePct,
  });

  const taxFmv = computeTaxByCategory({
    category: inputs.taxpayerCategory,
    grossProceeds: fairMarketValueTransferred,
    netCapitalGain: capitalGainBasedOnFmv,
    corporateTaxRatePct,
    isArticle31EEligible,
    individualScheme,
    individualFlatRatePct,
    customRatePct: inputs.customPphRatePct,
  });

  // Also compute pure legacy TaxLiabilityResult for direct Markdown worksheet & audit trail parity
  const legacyTaxLiabilityResult = calculateTaxLiability({
    sharesTransferred,
    totalSharesOutstanding: safeTotalShares,
    bookValuePerShare: acquisitionCostPerShareUsed,
    fairValuePerShare: fairValuePerShareUsed,
    taxSubjectType,
    subjekPengalihName,
    companyName,
    corporateTaxRatePct,
    isArticle31EEligible,
    individualScheme,
    individualFlatRatePct,
  });

  const isGrossBased =
    inputs.taxpayerCategory === 'saham_bursa_final' || inputs.taxpayerCategory === 'wpln_pasal_26';

  const taxBaseUsed = inputs.useValuationFairValueAsTaxBase
    ? isGrossBased
      ? fairMarketValueTransferred
      : Math.max(0, capitalGainBasedOnFmv)
    : isGrossBased
      ? reportedTransactionValue
      : Math.max(0, capitalGainReported);

  const potentialTaxUnderpayment = Math.max(0, taxFmv.taxAmount - taxReported.taxAmount);

  return {
    ownershipTransferredPct,
    fairMarketValueTransferred,
    reportedTransactionValue,
    valuationGapAmount,
    valuationGapPct,
    totalAcquisitionCost,
    capitalGainReported,
    capitalGainBasedOnFmv,
    taxBaseUsed,
    effectiveTaxRatePct: inputs.useValuationFairValueAsTaxBase
      ? taxFmv.effectiveRatePct
      : taxReported.effectiveRatePct,
    taxRuleReference: taxFmv.ruleRef,
    estimatedPphReported: taxReported.taxAmount,
    estimatedPphBasedOnFmv: taxFmv.taxAmount,
    potentialTaxUnderpayment,
    bookValueBasisUsed,
    fairValuePerShareUsed,
    acquisitionCostPerShareUsed,
    reportedPricePerShareUsed,
    valuationGapPerShare,
    gainPerShareBasedOnFmv,
    gainPerShareReported,
    gainPercentageBasedOnFmv,
    isGainBasedOnFmv: capitalGainBasedOnFmv > 0,
    taxSubjectType,
    corporateTaxRatePct,
    isArticle31EEligible,
    individualScheme,
    individualFlatRatePct,
    bracketsProgressionFmv: taxFmv.brackets,
    bracketsProgressionReported: taxReported.brackets,
    taxRegimeExplanation: taxFmv.regimeExplanation,
    taxAuditNarrative: legacyTaxLiabilityResult.taxAuditNarrative,
    legacyTaxLiabilityResult,
  };
}
