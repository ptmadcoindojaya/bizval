/**
 * Utilitas dan Logika Kalkulasi Potensi PPh Pengalihan Saham
 * Sesuai UU Pajak Penghasilan (UU No. 7/1983 stdtd UU HPP No. 7/2021)
 * serta PMK 79/2023 & PMK 172/2023 (Penilaian Perpajakan & Transfer Pricing)
 */

export type TaxSubjectType = 'BADAN' | 'ORANG_PRIBADI';

export type BookValueBasis = 'EQUITY_BOOK_VALUE' | 'PAR_VALUE' | 'CUSTOM';

export interface TaxBracketProgression {
  bracketNumber: number;
  label: string;
  minAmount: number;
  maxAmount: number | null; // null for unlimited
  ratePct: number;
  taxableInBracket: number;
  taxAmountInBracket: number;
  description: string;
}

export type IndividualTaxScheme = 'PROGRESIF_PASAL_17' | 'FINAL_PP55_05' | 'FLAT_MARGINAL';

export interface TaxLiabilityInput {
  sharesTransferred: number;
  totalSharesOutstanding: number;
  bookValuePerShare: number;
  fairValuePerShare: number;
  taxSubjectType: TaxSubjectType;
  subjekPengalihName?: string;
  companyName?: string;
  // Corporate options
  corporateTaxRatePct?: number; // default 22%
  isArticle31EEligible?: boolean; // fasilitas diskon 50%
  // Individual options
  individualScheme?: IndividualTaxScheme;
  individualFlatRatePct?: number; // e.g. 35% if top bracket
}

export function detectDefaultTaxSubjectType(subjekPengalihName?: string): TaxSubjectType {
  const s = (subjekPengalihName || '').trim().toLowerCase();
  if (
    s.startsWith('pt ') ||
    s.startsWith('pt.') ||
    s.includes(' pt ') ||
    s.startsWith('cv ') ||
    s.startsWith('cv.') ||
    s.includes('corp') ||
    s.includes('holding') ||
    s.includes('tbk') ||
    s.includes('ltd') ||
    s.includes('yayasan') ||
    s.includes('koperasi') ||
    s.includes('firma') ||
    s.includes('persero') ||
    s.includes('bumn') ||
    s.includes('bumd')
  ) {
    return 'BADAN';
  }
  return 'ORANG_PRIBADI';
}

export interface TaxLiabilityResult {
  sharesTransferred: number;
  bookValuePerShare: number;
  fairValuePerShare: number;
  totalBookValueRp: number;
  totalFairValueRp: number;
  capitalGainRp: number;
  isGain: boolean;
  gainPerShareRp: number;
  gainPercentage: number;
  taxSubjectType: TaxSubjectType;
  individualScheme?: IndividualTaxScheme;
  corporateTaxRatePct?: number;
  isArticle31EEligible?: boolean;
  effectiveTaxRatePct: number;
  estimatedTaxLiabilityRp: number;
  bracketsProgression: TaxBracketProgression[];
  taxRegimeExplanation: string;
  taxAuditNarrative: string;
}

/**
 * Batas Lapisan Tarif PPh Orang Pribadi Pasal 17 ayat (1) huruf a UU HPP:
 * 1. s.d. Rp 60.000.000 -> 5%
 * 2. > Rp 60.000.000 s.d. Rp 250.000.000 -> 15%
 * 3. > Rp 250.000.000 s.d. Rp 500.000.000 -> 25%
 * 4. > Rp 500.000.000 s.d. Rp 5.000.000.000 -> 30%
 * 5. > Rp 5.000.000.000 -> 35%
 */
export const INDIVIDUAL_TAX_BRACKETS_UU_HPP = [
  {
    min: 0,
    max: 60_000_000,
    rate: 5,
    label: 'Lapisan I (s.d. Rp 60 Jt)',
    desc: 'Penghasilan Kena Pajak sampai dengan Rp 60.000.000',
  },
  {
    min: 60_000_000,
    max: 250_000_000,
    rate: 15,
    label: 'Lapisan II (> Rp 60 Jt - Rp 250 Jt)',
    desc: 'Penghasilan Kena Pajak di atas Rp 60 Jt s.d. Rp 250 Jt',
  },
  {
    min: 250_000_000,
    max: 500_000_000,
    rate: 25,
    label: 'Lapisan III (> Rp 250 Jt - Rp 500 Jt)',
    desc: 'Penghasilan Kena Pajak di atas Rp 250 Jt s.d. Rp 500 Jt',
  },
  {
    min: 500_000_000,
    max: 5_000_000_000,
    rate: 30,
    label: 'Lapisan IV (> Rp 500 Jt - Rp 5 Miliar)',
    desc: 'Penghasilan Kena Pajak di atas Rp 500 Jt s.d. Rp 5 Miliar',
  },
  {
    min: 5_000_000_000,
    max: null,
    rate: 35,
    label: 'Lapisan V (> Rp 5 Miliar)',
    desc: 'Penghasilan Kena Pajak di atas Rp 5 Miliar (Tarif Puncak)',
  },
];

/**
 * Menghitung progresi lapisan tarif PPh Orang Pribadi Pasal 17 UU HPP
 */
export function computeIndividualProgressiveBrackets(taxableGain: number): {
  totalTax: number;
  effectiveRatePct: number;
  brackets: TaxBracketProgression[];
} {
  if (taxableGain <= 0) {
    return { totalTax: 0, effectiveRatePct: 0, brackets: [] };
  }

  let remainingGain = taxableGain;
  let totalTax = 0;
  const brackets: TaxBracketProgression[] = [];

  for (let i = 0; i < INDIVIDUAL_TAX_BRACKETS_UU_HPP.length; i++) {
    const b = INDIVIDUAL_TAX_BRACKETS_UU_HPP[i];
    if (remainingGain <= 0) break;

    const bracketCapacity = b.max !== null ? b.max - b.min : Infinity;
    const taxableInBracket = Math.min(remainingGain, bracketCapacity);
    const taxInBracket = taxableInBracket * (b.rate / 100);

    brackets.push({
      bracketNumber: i + 1,
      label: b.label,
      minAmount: b.min,
      maxAmount: b.max,
      ratePct: b.rate,
      taxableInBracket,
      taxAmountInBracket: taxInBracket,
      description: b.desc,
    });

    totalTax += taxInBracket;
    remainingGain -= taxableInBracket;
  }

  const effectiveRatePct = taxableGain > 0 ? (totalTax / taxableGain) * 100 : 0;
  return { totalTax, effectiveRatePct, brackets };
}

/**
 * Menghitung potensi PPh pengalihan saham secara deterministik
 */
export function calculateTaxLiability(input: TaxLiabilityInput): TaxLiabilityResult {
  const {
    sharesTransferred,
    bookValuePerShare,
    fairValuePerShare,
    taxSubjectType,
    corporateTaxRatePct = 22,
    isArticle31EEligible = false,
    individualScheme = 'PROGRESIF_PASAL_17',
    individualFlatRatePct = 35,
  } = input;

  const validShares = Math.max(0, sharesTransferred);
  const validBookValue = Math.max(0, bookValuePerShare);
  const validFairValue = Math.max(0, fairValuePerShare);

  // 1. Total Nilai Berdasarkan Nilai Buku / Dasar Perolehan & Nilai Wajar
  const totalBookValueRp = validShares * validBookValue;
  const totalFairValueRp = validShares * validFairValue;

  // 2. Selisih / Keuntungan Pengalihan Saham (Capital Gain)
  const capitalGainRp = totalFairValueRp - totalBookValueRp;
  const isGain = capitalGainRp > 0;
  const gainPerShareRp = validShares > 0 ? validFairValue - validBookValue : 0;
  const gainPercentage = totalBookValueRp > 0 ? (capitalGainRp / totalBookValueRp) * 100 : 0;

  let effectiveTaxRatePct = 0;
  let estimatedTaxLiabilityRp = 0;
  let bracketsProgression: TaxBracketProgression[] = [];
  let taxRegimeExplanation = '';

  if (!isGain) {
    effectiveTaxRatePct = 0;
    estimatedTaxLiabilityRp = 0;
    taxRegimeExplanation =
      'Tidak timbul potensi PPh terutang karena Nilai Wajar pengalihan saham tidak melebihi Nilai Buku/Dasar Perolehan (Capital Loss / Impas). Kerugian ini secara fiskal dapat diperhitungkan sebagai pengurang penghasilan bruto sesuai ketentuan perpajakan.';
  } else if (taxSubjectType === 'BADAN') {
    const appliedRate = isArticle31EEligible ? corporateTaxRatePct * 0.5 : corporateTaxRatePct;
    effectiveTaxRatePct = appliedRate;
    estimatedTaxLiabilityRp = capitalGainRp * (appliedRate / 100);

    taxRegimeExplanation = isArticle31EEligible
      ? `Keuntungan pengalihan saham dikenakan PPh Badan dengan fasilitas Pasal 31E UU PPh (pengurangan tarif 50% sehingga tarif efektif menjadi ${appliedRate.toFixed(1)}%).`
      : `Keuntungan pengalihan saham diperhitungkan sebagai Penghasilan Kena Pajak Badan dengan tarif umum PPh Badan sebesar ${appliedRate.toFixed(1)}% sesuai Pasal 17 ayat (1) huruf b UU PPh jo. UU HPP No. 7/2021.`;
  } else {
    if (individualScheme === 'FINAL_PP55_05') {
      effectiveTaxRatePct = 0.5;
      estimatedTaxLiabilityRp = capitalGainRp * 0.005;
      taxRegimeExplanation =
        'Keuntungan pengalihan saham diestimasi menggunakan PPh Final 0,5% (referensi PP 55/2022 apabila memenuhi syarat subjek/objek tertentu; harap verifikasi kelayakan objek non-final Pasal 4 ayat (1) huruf d UU PPh).';
    } else if (individualScheme === 'FLAT_MARGINAL') {
      effectiveTaxRatePct = individualFlatRatePct;
      estimatedTaxLiabilityRp = capitalGainRp * (individualFlatRatePct / 100);
      taxRegimeExplanation = `Keuntungan pengalihan saham diestimasi menggunakan tarif marginal Wajib Pajak Orang Pribadi sebesar ${individualFlatRatePct.toFixed(1)}% (dengan asumsi penghasilan neto tahun berjalan telah melampaui lapisan tertinggi Pasal 17 UU PPh).`;
    } else {
      const prog = computeIndividualProgressiveBrackets(capitalGainRp);
      bracketsProgression = prog.brackets;
      estimatedTaxLiabilityRp = prog.totalTax;
      effectiveTaxRatePct = prog.effectiveRatePct;
      taxRegimeExplanation = `Keuntungan pengalihan saham dihitung bertingkat mengikuti tarif progresif Pasal 17 ayat (1) huruf a UU PPh jo. UU Harmonisasi Peraturan Perpajakan (UU HPP No. 7/2021), menghasilkan tarif efektif rata-rata ${effectiveTaxRatePct.toFixed(2)}%.`;
    }
  }

  const taxSubjectLabel = taxSubjectType === 'BADAN' ? 'Badan' : 'Orang Pribadi';
  const taxAuditNarrative = `Perhitungan selisih nilai pengalihan saham ini menggunakan perbandingan antara dasar perolehan/nilai buku historis dan nilai wajar hasil penilaian independen (pasca-DLOC & DLOM). Potensi PPh dihitung berdasarkan status subjek pajak [${taxSubjectLabel}] untuk keperluan pelaporan dan kepatuhan perpajakan sesuai ketentuan perundang-undangan yang berlaku di Indonesia.`;

  return {
    sharesTransferred: validShares,
    bookValuePerShare: validBookValue,
    fairValuePerShare: validFairValue,
    totalBookValueRp,
    totalFairValueRp,
    capitalGainRp,
    isGain,
    gainPerShareRp,
    gainPercentage,
    taxSubjectType,
    individualScheme,
    corporateTaxRatePct,
    isArticle31EEligible,
    effectiveTaxRatePct,
    estimatedTaxLiabilityRp,
    bracketsProgression,
    taxRegimeExplanation,
    taxAuditNarrative,
  };
}

/**
 * Menghasilkan ringkasan kertas kerja PPh dalam format Markdown
 */
export function generateTaxMarkdownWorksheet(
  res: TaxLiabilityResult,
  companyName: string,
  subjekPengalih: string,
  extra?: {
    reportedPricePerShare?: number;
    reportedTransactionValue?: number;
    valuationGapAmount?: number;
    sellingCosts?: number;
    estimatedPphReported?: number;
    potentialTaxUnderpayment?: number;
  }
): string {
  const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
  const nf2 = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const lines: string[] = [
    `### KERTAS KERJA PENILAIAN PERPAJAKAN: POTENSI CAPITAL GAIN & PPh PENGALIHAN SAHAM`,
    `**Objek Penilaian:** ${companyName}`,
    `**Pihak yang Mengalihkan:** ${subjekPengalih} (${res.taxSubjectType === 'BADAN' ? 'Wajib Pajak Badan' : 'Wajib Pajak Orang Pribadi'})`,
    `**Tanggal Analisis:** ${new Date().toLocaleDateString('id-ID')}`,
    `**Dasar Hukum:** UU PPh stdtd UU HPP No. 7/2021, PMK 79/2023 & PMK 172/2023`,
    '',
    '---',
    '',
    '#### 1. Ringkasan Parameter & Selisih Nilai (Capital Gain)',
    '| Parameter | Nilai per Lembar | Total Nominal (Rp) | Catatan / Basis |',
    '| :--- | :---: | :---: | :--- |',
    `| **Jumlah Saham Dialihkan** | - | **${nf.format(res.sharesTransferred)} Lembar** | Porsi Kepemilikan yang Ditransaksikan |`,
    `| **Nilai Buku / Dasar Perolehan** | Rp ${nf2.format(res.bookValuePerShare)} | Rp ${nf.format(res.totalBookValueRp)} | Nilai Tercatat Neraca / Harga Perolehan |`,
    `| **Nilai Wajar Saham (FMV Tahap 4)** | Rp ${nf2.format(res.fairValuePerShare)} | Rp ${nf.format(res.totalFairValueRp)} | Hasil Akhir Valuasi (Setelah DLOC & DLOM) |`,
  ];

  if (extra?.reportedPricePerShare !== undefined && extra?.reportedTransactionValue !== undefined) {
    lines.push(
      `| **Harga Transaksi Dilaporkan WP** | Rp ${nf2.format(extra.reportedPricePerShare)} | Rp ${nf.format(extra.reportedTransactionValue)} | Nilai Transaksi Dilaporkan |`
    );
    lines.push(
      `| **Selisih Nilai Wajar vs Dilaporkan** | Rp ${nf2.format(res.fairValuePerShare - extra.reportedPricePerShare)} | Rp ${nf.format(extra.valuationGapAmount ?? 0)} | Indikasi Deviasi / Transfer Pricing |`
    );
  }

  lines.push(
    `| **Selisih / Capital Gain (FMV vs Dasar)** | **Rp ${nf2.format(res.gainPerShareRp)}** | **Rp ${nf.format(res.capitalGainRp)}** | **${res.isGain ? 'Objek Penghasilan Kena Pajak' : 'Capital Loss / Impas'} (${res.gainPercentage >= 0 ? '+' : ''}${nf2.format(res.gainPercentage)}%)** |`
  );

  lines.push(
    '',
    '---',
    '',
    '#### 2. Estimasi Kewajiban Pajak Penghasilan (PPh)',
    `- **Status Subjek Pajak:** ${res.taxSubjectType === 'BADAN' ? 'Wajib Pajak Badan (Corporate)' : 'Wajib Pajak Orang Pribadi (Individual)'}`,
    `- **Regim Tarif:** ${res.taxRegimeExplanation}`,
    `- **Tarif Pajak Efektif:** **${nf2.format(res.effectiveTaxRatePct)}%**`,
    `- **Estimasi Potensi PPh Terutang (Berbasis FMV):** **Rp ${nf.format(res.estimatedTaxLiabilityRp)}**`
  );

  if (extra?.estimatedPphReported !== undefined && extra?.potentialTaxUnderpayment !== undefined) {
    lines.push(`- **Estimasi PPh Versi Dilaporkan WP:** Rp ${nf.format(extra.estimatedPphReported)}`);
    lines.push(
      `- **Potensi Koreksi / Kurang Bayar PPh:** **Rp ${nf.format(extra.potentialTaxUnderpayment)}**`
    );
  }

  if (res.bracketsProgression.length > 0) {
    lines.push(
      '',
      '#### 3. Rincian Lapisan Tarif Progresif Pasal 17 UU HPP',
      '| Lapisan | Tarif | Penghasilan Kena Pajak (Rp) | PPh Terutang (Rp) |',
      '| :--- | :---: | ---: | ---: |'
    );
    res.bracketsProgression.forEach((b) => {
      lines.push(
        `| ${b.label} | ${b.ratePct}% | Rp ${nf.format(b.taxableInBracket)} | Rp ${nf.format(b.taxAmountInBracket)} |`
      );
    });
  }

  lines.push(
    '',
    '---',
    '',
    '#### Catatan Kepatuhan & Audit Trail Perpajakan',
    `> *"${res.taxAuditNarrative}"*`
  );

  return lines.join('\n');
}
