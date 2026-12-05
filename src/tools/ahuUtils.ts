import {
  buildStyledXlsxBlob,
  XlsxCellSpec,
  XlsxCellStyle,
  XlsxMergeSpec,
} from './styledXlsxWriter';
import {
  AhuBeneficialOwnerSummary,
  AhuHighlightRole,
  AhuLegalMetadata,
  AhuRelatedPartyBasis,
  AhuShareholderEntity,
  AhuTransactionData,
  CompanyMetadata,
} from '../types/valuation';
import {
  AhuCompanyProfile,
  AhuTransaction,
  isOfficialAhuJsonStructure,
  normalizeEntityKey,
  parseAhuJsonInput,
  resolveTransactionDeedDate,
} from './ahuAnalyzer/ahuParser';
import {
  SelectedPairSpecialRelationSummary,
  SpecialRelationshipReport,
  analyzeSelectedPairSpecialRelationship,
  analyzeSpecialRelationships,
} from './ahuAnalyzer/specialRelationshipAnalyzer';

export interface AhuComputedTotals {
  totalSaham1: number;
  totalModal1: number;
  totalPersen1: number;
  hasDataAkta1: boolean;
  isIntegrityValidAkta1: boolean;
  totalSaham2: number;
  totalModal2: number;
  totalPersen2: number;
  hasDataAkta2: boolean;
  isIntegrityValidAkta2: boolean;
  isOverallIntegrityValid: boolean;
  integrityErrors: string[];
}

const MIN_VALID_PERCENT_TOTAL = 99.98;
const MAX_VALID_PERCENT_TOTAL = 100.02;

/**
 * Perhitungan Persentase Presisi Tinggi dengan pembulatan ke atas (Ceiling) 2 digit desimal.
 * Menggunakan aritmetika BigInt berskala 10.000 agar bebas galat floating-point IEEE 754.
 */
export function calculatePreciseCeilingPercentage(
  partValue: number,
  totalRealValue: number
): number {
  if (
    !Number.isFinite(partValue) ||
    !Number.isFinite(totalRealValue) ||
    partValue <= 0 ||
    totalRealValue <= 0
  ) {
    return 0;
  }

  if (Number.isInteger(partValue) && Number.isInteger(totalRealValue)) {
    const numerator = BigInt(Math.round(partValue));
    const denominator = BigInt(Math.round(totalRealValue));
    const scaled = numerator * 10000n;
    const quotient = scaled / denominator;
    const remainder = scaled % denominator;
    const ceiledHundredths = remainder > 0n ? quotient + 1n : quotient;
    return Number(ceiledHundredths) / 100;
  }

  const exactPct = (partValue * 100) / totalRealValue;
  const ceiled = Math.ceil(exactPct * 100 - 1e-12) / 100;
  return Number(ceiled.toFixed(2));
}

export function parseAhuPercentageNumber(val: number | string): number {
  if (val === '' || val === null || val === undefined) return 0;
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  const normalized = String(val).trim().replace(',', '.').replace(/[^0-9.-]/g, '');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatAhuInt(val: number | ''): string {
  if (val === '' || val === null || val === undefined || Number(val) === 0) return '';
  return new Intl.NumberFormat('id-ID').format(Number(val));
}

export function formatAhuPctDisplay(val: number | string): string {
  const num = parseAhuPercentageNumber(val);
  if (num <= 0) return '';
  const rounded = Math.round(num * 100) / 100;
  if (Number.isInteger(rounded)) {
    return `${rounded}%`;
  }
  return `${rounded.toFixed(2).replace('.', ',')}%`;
}

const ID_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const MONTH_ALIAS_MAP: Record<string, number> = {
  januari: 0,
  jan: 0,
  january: 0,
  februari: 1,
  feb: 1,
  february: 1,
  pebruari: 1,
  maret: 2,
  mar: 2,
  march: 2,
  april: 3,
  apr: 3,
  mei: 4,
  may: 4,
  juni: 5,
  jun: 5,
  june: 5,
  juli: 6,
  jul: 6,
  july: 6,
  agustus: 7,
  agu: 7,
  agt: 7,
  aug: 7,
  august: 7,
  september: 8,
  sep: 8,
  sept: 8,
  oktober: 9,
  okt: 9,
  oct: 9,
  october: 9,
  november: 10,
  nov: 10,
  nopember: 10,
  nop: 10,
  desember: 11,
  des: 11,
  dec: 11,
  december: 11,
};

/**
 * Memformat tanggal akta ke format resmi Indonesia "dd mmmm yyyy" (contoh: "01 Januari 2026").
 * Mendukung masukan "dd/mm/yyyy", "dd-mm-yyyy", "yyyy-mm-dd", maupun "1 Januari 2026".
 */
export function formatAktaDateIndonesian(rawDate: string): string {
  const clean = (rawDate || '').trim();
  if (!clean) return '';

  // Format ISO: yyyy-mm-dd
  const isoMatch = clean.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const monthIdx = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    if (monthIdx >= 0 && monthIdx <= 11 && day >= 1 && day <= 31) {
      return `${String(day).padStart(2, '0')} ${ID_MONTHS[monthIdx]} ${year}`;
    }
  }

  // Format dd/mm/yyyy atau dd-mm-yyyy
  const dmyMatch = clean.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const monthIdx = Number(dmyMatch[2]) - 1;
    const year = Number(dmyMatch[3]);
    if (monthIdx >= 0 && monthIdx <= 11 && day >= 1 && day <= 31) {
      return `${String(day).padStart(2, '0')} ${ID_MONTHS[monthIdx]} ${year}`;
    }
  }

  // Format "1 Januari 2026" atau "01 jan 2026"
  const textMatch = clean.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (textMatch) {
    const day = Number(textMatch[1]);
    const monthKey = textMatch[2].toLowerCase();
    const year = Number(textMatch[3]);
    const monthIdx = MONTH_ALIAS_MAP[monthKey];
    if (monthIdx !== undefined && day >= 1 && day <= 31) {
      return `${String(day).padStart(2, '0')} ${ID_MONTHS[monthIdx]} ${year}`;
    }
  }

  return clean;
}

/**
 * Judul dokumen/tabel AHU sesuai format referensi:
 * "Daftar Perubahan Pemegang Saham [Nama Objek/PT]"
 */
export function buildAhuTableTitle(companyName?: string): string {
  const clean = (companyName || '').trim();
  return `Daftar Perubahan Pemegang Saham ${clean || 'PT .....'}`;
}

/**
 * Label baris header grup akta sesuai format referensi gambar:
 * "Akta No. XX (sebelum perubahan)" atau "Akta No. XX (saat perubahan)"
 */
export function buildAktaGroupTitle(nomor: string, idx: 1 | 2): string {
  const cleanNo = (nomor || '').trim();
  const suffix = idx === 1 ? '(sebelum perubahan)' : '(saat perubahan)';
  if (!cleanNo) {
    return `Akta No. .... ${suffix}`;
  }
  const normalizedNo = cleanNo
    .replace(/^akta\s*/i, '')
    .replace(/^(nomor|no\.?)\s*/i, '')
    .trim();
  return `Akta No. ${normalizedNo || '....'} ${suffix}`;
}

export function buildAktaHeaderLabel(
  nomor: string,
  tanggal: string,
  fallbackIdx: 1 | 2
): string {
  const cleanNo = (nomor || '').trim();
  const cleanDate = formatAktaDateIndonesian(tanggal);
  if (!cleanNo && !cleanDate) {
    return fallbackIdx === 1 ? 'Akta 1 (Sebelum Perubahan)' : 'Akta 2 (Saat Perubahan)';
  }
  const prefix = cleanNo
    ? cleanNo.toLowerCase().startsWith('akta')
      ? cleanNo
      : cleanNo.toLowerCase().startsWith('no')
        ? `Akta ${cleanNo}`
        : `Akta No. ${cleanNo}`
    : fallbackIdx === 1
      ? 'Akta 1'
      : 'Akta 2';
  return cleanDate ? `${prefix} (${cleanDate})` : prefix;
}

/**
 * Mengganti seluruh tanggal berformat angka slash (dd/mm/yyyy atau d/m/yyyy)
 * di dalam teks narasi menjadi format bulan lengkap bahasa Indonesia (dd mmmm yyyy,
 * misalnya "25/08/2022" -> "25 Agustus 2022") tanpa mengubah nomor surat/dokumen.
 */
export function replaceSlashDatesWithIndonesian(text: string): string {
  if (!text) return '';
  return text.replace(/\b(\d{1,2})\/(\d{1,2})\/((?:19|20)\d{2})\b/g, (match, d, m, y) => {
    const day = Number(d);
    const month = Number(m);
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
      return formatAktaDateIndonesian(`${d}/${m}/${y}`);
    }
    return match;
  });
}

/**
 * Format label akta yang mengalir alami dalam paragraf laporan formal DJP,
 * misalnya: "Akta Nomor 30 tanggal 26 Januari 2022".
 */
export function buildAktaProseLabel(
  nomor: string,
  tanggal: string,
  fallbackLabel: string
): string {
  const cleanNo = (nomor || '').trim();
  const rawDate = (tanggal || '').trim();
  const cleanDate = rawDate
    ? /^tanggal\b/i.test(rawDate)
      ? replaceSlashDatesWithIndonesian(rawDate)
      : formatAktaDateIndonesian(rawDate)
    : '';
  if (!cleanNo && !cleanDate) return fallbackLabel;

  let noPart = '';
  if (cleanNo) {
    if (/^akta\b/i.test(cleanNo)) {
      noPart = cleanNo;
    } else if (/^(nomor|no\.?)\b/i.test(cleanNo)) {
      noPart = `Akta ${cleanNo.replace(/^no\.?\s*/i, 'Nomor ')}`;
    } else {
      noPart = `Akta Nomor ${cleanNo}`;
    }
  } else {
    noPart = fallbackLabel;
  }

  if (!cleanDate) return noPart;
  const datePart = /^tanggal\b/i.test(cleanDate) ? cleanDate : `tanggal ${cleanDate}`;
  return `${noPart} ${datePart}`;
}

export function computeSingleSourceTotals(
  rows: AhuShareholderEntity[],
  akta1Label = 'Akta 1',
  akta2Label = 'Akta 2'
): AhuComputedTotals {
  let totalSaham1 = 0;
  let totalModal1 = 0;
  let sumPersen1Hundredths = 0;

  let totalSaham2 = 0;
  let totalModal2 = 0;
  let sumPersen2Hundredths = 0;

  for (const r of rows) {
    const s1 = Number(r.jumlah_saham_1) || 0;
    const m1 = Number(r.nilai_modal_1) || 0;
    const p1 = parseAhuPercentageNumber(r.persentase_1);

    totalSaham1 += s1;
    totalModal1 += m1;
    sumPersen1Hundredths += Math.round(p1 * 100);

    const s2 = Number(r.jumlah_saham_2) || 0;
    const m2 = Number(r.nilai_modal_2) || 0;
    const p2 = parseAhuPercentageNumber(r.persentase_2);

    totalSaham2 += s2;
    totalModal2 += m2;
    sumPersen2Hundredths += Math.round(p2 * 100);
  }

  const totalPersen1 = sumPersen1Hundredths / 100;
  const totalPersen2 = sumPersen2Hundredths / 100;

  const hasDataAkta1 = totalSaham1 > 0 || totalModal1 > 0 || totalPersen1 > 0;
  const hasDataAkta2 = totalSaham2 > 0 || totalModal2 > 0 || totalPersen2 > 0;

  const isIntegrityValidAkta1 =
    !hasDataAkta1 ||
    (totalPersen1 >= MIN_VALID_PERCENT_TOTAL && totalPersen1 <= MAX_VALID_PERCENT_TOTAL);

  const isIntegrityValidAkta2 =
    !hasDataAkta2 ||
    (totalPersen2 >= MIN_VALID_PERCENT_TOTAL && totalPersen2 <= MAX_VALID_PERCENT_TOTAL);

  const integrityErrors: string[] = [];
  if (!isIntegrityValidAkta1) {
    integrityErrors.push(
      `Total Persentase pada ${akta1Label} tercatat ${formatAhuPctDisplay(totalPersen1) || '0%'} (di luar batas kewajaran 99,98% – 100,02% untuk Total Riil ${formatAhuInt(totalSaham1) || '0'} lembar saham). Klik "Hitung % Otomatis" atau periksa kembali Jumlah Lembar Saham per baris.`
    );
  }
  if (!isIntegrityValidAkta2) {
    integrityErrors.push(
      `Total Persentase pada ${akta2Label} tercatat ${formatAhuPctDisplay(totalPersen2) || '0%'} (di luar batas kewajaran 99,98% – 100,02% untuk Total Riil ${formatAhuInt(totalSaham2) || '0'} lembar saham). Klik "Hitung % Otomatis" atau periksa kembali Jumlah Lembar Saham per baris.`
    );
  }

  return {
    totalSaham1,
    totalModal1,
    totalPersen1,
    hasDataAkta1,
    isIntegrityValidAkta1,
    totalSaham2,
    totalModal2,
    totalPersen2,
    hasDataAkta2,
    isIntegrityValidAkta2,
    isOverallIntegrityValid: isIntegrityValidAkta1 && isIntegrityValidAkta2,
    integrityErrors,
  };
}

export type ResolvedAhuHighlightKind = AhuHighlightRole | 'legacy' | null;

/**
 * Menentukan peran sorotan otomatis dari selisih jumlah lembar saham (atau modal disetor bila lembar 0)
 * antara Akta 1 (sebelum perubahan) dan Akta 2 (saat perubahan).
 */
export function inferAhuRowHighlightRoleFromDelta(
  row: Pick<
    AhuShareholderEntity,
    'jumlah_saham_1' | 'jumlah_saham_2' | 'nilai_modal_1' | 'nilai_modal_2'
  >
): AhuHighlightRole | null {
  const s1 = Number(row.jumlah_saham_1) || 0;
  const s2 = Number(row.jumlah_saham_2) || 0;
  if (s2 < s1) return 'menyerahkan';
  if (s2 > s1) return 'menerima';
  const m1 = Number(row.nilai_modal_1) || 0;
  const m2 = Number(row.nilai_modal_2) || 0;
  if (m2 < m1) return 'menyerahkan';
  if (m2 > m1) return 'menerima';
  return null;
}

/**
 * Menyelesaikan status sorotan aktif baris pemegang saham AHU dengan kompatibilitas penuh
 * terhadap data tersimpan lama yang hanya memiliki `isHighlighted: true`.
 */
export function resolveAhuRowHighlightKind(
  row: Pick<
    AhuShareholderEntity,
    'isHighlighted' | 'highlightRole' | 'jumlah_saham_1' | 'jumlah_saham_2' | 'nilai_modal_1' | 'nilai_modal_2'
  >
): ResolvedAhuHighlightKind {
  if (row.highlightRole === 'menyerahkan' || row.highlightRole === 'menerima') {
    return row.highlightRole;
  }
  if (!row.isHighlighted) return null;
  return inferAhuRowHighlightRoleFromDelta(row) ?? 'legacy';
}

/**
 * Ekspor Data Transaksi AHU ke file Excel (.xlsx) 100% lokal di browser dengan styling penuh
 * (border grid penuh, merge header bertingkat, warna sorotan Menyerahkan/Menerima, format angka,
 * serta auto-width dan auto-height).
 * Struktur 12 kolom:
 * No | Nama Pemegang Saham | Alamat | NPWP |
 * Akta 1 (sebelum perubahan): Jabatan | Jml Saham (Lembar) | Modal Disetor (Rp) | % |
 * Akta 2 (saat perubahan):    Jabatan | Jml Saham (Lembar) | Modal Disetor (Rp) | %
 */
export function exportAhuToXlsxBlob(
  ahuData: AhuTransactionData,
  companyName: string
): { blob: Blob; filename: string } {
  const rows = ahuData.shareholders || [];
  const tableTitle = buildAhuTableTitle(companyName);
  const akta1GroupTitle = buildAktaGroupTitle(ahuData.nomorAkta1, 1);
  const akta2GroupTitle = buildAktaGroupTitle(ahuData.nomorAkta2, 2);
  const akta1DateDisplay = formatAktaDateIndonesian(ahuData.tanggalAkta1) || '-';
  const akta2DateDisplay = formatAktaDateIndonesian(ahuData.tanggalAkta2) || '-';
  const totals = computeSingleSourceTotals(
    rows,
    buildAktaHeaderLabel(ahuData.nomorAkta1, ahuData.tanggalAkta1, 1),
    buildAktaHeaderLabel(ahuData.nomorAkta2, ahuData.tanggalAkta2, 2)
  );

  const titleStyle: XlsxCellStyle = {
    fontName: 'Arial',
    fontSize: 12,
    bold: true,
    horizontal: 'center',
    vertical: 'center',
    border: 'none',
  };

  const headerBase: XlsxCellStyle = {
    fontName: 'Arial',
    fontSize: 9.5,
    bold: true,
    fontColor: '000000',
    fillColor: 'F1F5F9',
    border: 'all',
    horizontal: 'center',
    vertical: 'center',
    wrapText: true,
  };

  const headerAkta1: XlsxCellStyle = {
    ...headerBase,
    fillColor: 'EFF6FF',
  };

  const headerAkta2: XlsxCellStyle = {
    ...headerBase,
    fillColor: 'ECFDF5',
  };

  const sheetRows: Array<Array<XlsxCellSpec | null>> = [
    // Row 1 (r=0): Judul
    [{ value: tableTitle, style: titleStyle }],
    // Row 2 (r=1): Spasi
    [],
    // Row 3 (r=2): Header tingkat 1
    [
      { value: 'No', style: headerBase },
      { value: 'Nama Pemegang Saham', style: headerBase },
      { value: 'Alamat', style: headerBase },
      { value: 'NPWP', style: headerBase },
      { value: akta1GroupTitle, style: headerAkta1 },
      null,
      null,
      null,
      { value: akta2GroupTitle, style: headerAkta2 },
      null,
      null,
      null,
    ],
    // Row 4 (r=3): Header tingkat 2 (Tanggal akta)
    [
      null,
      null,
      null,
      null,
      { value: akta1DateDisplay, style: headerAkta1 },
      null,
      null,
      null,
      { value: akta2DateDisplay, style: headerAkta2 },
      null,
      null,
      null,
    ],
    // Row 5 (r=4): Header tingkat 3 (Sub-kolom)
    [
      null,
      null,
      null,
      null,
      { value: 'Jabatan', style: headerBase },
      { value: 'Jml Saham\n(Lembar)', style: headerBase },
      { value: 'Modal Disetor\n(Rp)', style: headerBase },
      { value: '%', style: headerBase },
      { value: 'Jabatan', style: headerBase },
      { value: 'Jml Saham\n(Lembar)', style: headerBase },
      { value: 'Modal Disetor\n(Rp)', style: headerBase },
      { value: '%', style: headerBase },
    ],
  ];

  rows.forEach((item, idx) => {
    const highlightKind = resolveAhuRowHighlightKind(item);
    const fillColor =
      highlightKind === 'menyerahkan'
        ? 'FEE2E2'
        : highlightKind === 'menerima'
          ? 'DCFCE7'
          : highlightKind === 'legacy'
            ? 'FEF3C7'
            : undefined;

    const baseCell: XlsxCellStyle = {
      fontName: 'Arial',
      fontSize: 9.5,
      fontColor: '000000',
      fillColor,
      border: 'all',
      vertical: 'center',
      wrapText: true,
    };

    const s1 =
      item.jumlah_saham_1 !== '' && Number(item.jumlah_saham_1) > 0
        ? Number(item.jumlah_saham_1)
        : null;
    const m1 =
      item.nilai_modal_1 !== '' && Number(item.nilai_modal_1) > 0
        ? Number(item.nilai_modal_1)
        : null;
    const rawP1 = parseAhuPercentageNumber(item.persentase_1);
    const p1 = rawP1 > 0 ? Math.round(rawP1 * 100) / 10000 : null;

    const s2 =
      item.jumlah_saham_2 !== '' && Number(item.jumlah_saham_2) > 0
        ? Number(item.jumlah_saham_2)
        : null;
    const m2 =
      item.nilai_modal_2 !== '' && Number(item.nilai_modal_2) > 0
        ? Number(item.nilai_modal_2)
        : null;
    const rawP2 = parseAhuPercentageNumber(item.persentase_2);
    const p2 = rawP2 > 0 ? Math.round(rawP2 * 100) / 10000 : null;

    sheetRows.push([
      { value: idx + 1, style: { ...baseCell, horizontal: 'center', numFmt: '0' } },
      { value: item.nama_pemegang_saham || '', style: { ...baseCell, horizontal: 'left' } },
      { value: item.alamat || '', style: { ...baseCell, horizontal: 'left' } },
      {
        value: item.npwp ? String(item.npwp) : '',
        style: { ...baseCell, horizontal: 'center', numFmt: '@' },
      },
      { value: (item.jabatan_1 || '').trim(), style: { ...baseCell, horizontal: 'left' } },
      { value: s1, style: { ...baseCell, horizontal: 'right', numFmt: '#,##0' } },
      { value: m1, style: { ...baseCell, horizontal: 'right', numFmt: '#,##0' } },
      { value: p1, style: { ...baseCell, horizontal: 'center', numFmt: '0.00%' } },
      { value: (item.jabatan_2 || '').trim(), style: { ...baseCell, horizontal: 'left' } },
      { value: s2, style: { ...baseCell, horizontal: 'right', numFmt: '#,##0' } },
      { value: m2, style: { ...baseCell, horizontal: 'right', numFmt: '#,##0' } },
      { value: p2, style: { ...baseCell, horizontal: 'center', numFmt: '0.00%' } },
    ]);
  });

  const totalRowIdx = sheetRows.length;
  const totalBase: XlsxCellStyle = {
    fontName: 'Arial',
    fontSize: 9.5,
    bold: true,
    fontColor: '000000',
    fillColor: 'F1F5F9',
    border: 'all',
    vertical: 'center',
    wrapText: true,
  };

  sheetRows.push([
    { value: 'Total', style: { ...totalBase, horizontal: 'center' } },
    null,
    null,
    null,
    { value: '', style: { ...totalBase, horizontal: 'left' } },
    {
      value: totals.totalSaham1 > 0 ? totals.totalSaham1 : null,
      style: { ...totalBase, horizontal: 'right', numFmt: '#,##0' },
    },
    {
      value: totals.totalModal1 > 0 ? totals.totalModal1 : null,
      style: { ...totalBase, horizontal: 'right', numFmt: '#,##0' },
    },
    {
      value: totals.totalPersen1 > 0 ? Math.round(totals.totalPersen1 * 100) / 10000 : null,
      style: { ...totalBase, horizontal: 'center', numFmt: '0.00%' },
    },
    { value: '', style: { ...totalBase, horizontal: 'left' } },
    {
      value: totals.totalSaham2 > 0 ? totals.totalSaham2 : null,
      style: { ...totalBase, horizontal: 'right', numFmt: '#,##0' },
    },
    {
      value: totals.totalModal2 > 0 ? totals.totalModal2 : null,
      style: { ...totalBase, horizontal: 'right', numFmt: '#,##0' },
    },
    {
      value: totals.totalPersen2 > 0 ? Math.round(totals.totalPersen2 * 100) / 10000 : null,
      style: { ...totalBase, horizontal: 'center', numFmt: '0.00%' },
    },
  ]);

  const merges: XlsxMergeSpec[] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 11 } }, // Title A1:L1
    { s: { r: 2, c: 0 }, e: { r: 4, c: 0 } }, // No A3:A5
    { s: { r: 2, c: 1 }, e: { r: 4, c: 1 } }, // Nama Pemegang Saham B3:B5
    { s: { r: 2, c: 2 }, e: { r: 4, c: 2 } }, // Alamat C3:C5
    { s: { r: 2, c: 3 }, e: { r: 4, c: 3 } }, // NPWP D3:D5
    { s: { r: 2, c: 4 }, e: { r: 2, c: 7 } }, // Akta 1 title E3:H3
    { s: { r: 3, c: 4 }, e: { r: 3, c: 7 } }, // Akta 1 date E4:H4
    { s: { r: 2, c: 8 }, e: { r: 2, c: 11 } }, // Akta 2 title I3:L3
    { s: { r: 3, c: 8 }, e: { r: 3, c: 11 } }, // Akta 2 date I4:L4
    { s: { r: totalRowIdx, c: 0 }, e: { r: totalRowIdx, c: 3 } }, // Total A..D
  ];

  const blob = buildStyledXlsxBlob([
    {
      name: 'Data Transaksi AHU',
      rows: sheetRows,
      merges,
      colWidths: [
        { fixed: 6 }, // No
        { min: 22, max: 32 }, // Nama Pemegang Saham
        { min: 26, max: 42 }, // Alamat
        { min: 22, max: 26 }, // NPWP
        { min: 15, max: 22 }, // Jabatan Akta 1
        { min: 16, max: 22 }, // Jml Saham Akta 1
        { min: 20, max: 26 }, // Modal Disetor Akta 1
        { min: 11, max: 14 }, // % Akta 1
        { min: 15, max: 22 }, // Jabatan Akta 2
        { min: 16, max: 22 }, // Jml Saham Akta 2
        { min: 20, max: 26 }, // Modal Disetor Akta 2
        { min: 11, max: 14 }, // % Akta 2
      ],
      rowHeights: {
        0: 26,
        1: 8,
        2: 22,
        3: 20,
        4: 32,
        [totalRowIdx]: 24,
      },
      orientation: 'landscape',
      defaultFontSize: 9.5,
    },
  ]);

  const safeCompany = (companyName || 'Perusahaan')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  const now = new Date();
  const timestamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(
    now.getMinutes()
  ).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;

  return {
    blob,
    filename: `Data_AHU_${safeCompany || 'Perusahaan'}_${timestamp}.xlsx`,
  };
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Menghasilkan HTML siap cetak / PDF untuk Tabel Daftar Perubahan Pemegang Saham (Data AHU)
 * yang 100% sinkron dengan pratinjau tabel dan ekspor .xlsx (12 kolom dengan Jabatan per akta).
 */
export function buildAhuPrintableHtml(
  ahuData: AhuTransactionData,
  companyName: string
): string {
  const rows = ahuData.shareholders || [];
  const tableTitle = buildAhuTableTitle(companyName);
  const akta1GroupTitle = buildAktaGroupTitle(ahuData.nomorAkta1, 1);
  const akta2GroupTitle = buildAktaGroupTitle(ahuData.nomorAkta2, 2);
  const akta1DateDisplay = formatAktaDateIndonesian(ahuData.tanggalAkta1) || '-';
  const akta2DateDisplay = formatAktaDateIndonesian(ahuData.tanggalAkta2) || '-';
  const totals = computeSingleSourceTotals(rows, akta1GroupTitle, akta2GroupTitle);

  const bodyRowsHtml = rows
    .map((item, idx) => {
      const highlightKind = resolveAhuRowHighlightKind(item);
      const rowClass =
        highlightKind === 'menyerahkan'
          ? ' class="highlight-menyerahkan"'
          : highlightKind === 'menerima'
            ? ' class="highlight-menerima"'
            : highlightKind === 'legacy'
              ? ' class="highlight-row"'
              : '';
      return `
      <tr${rowClass}>
        <td class="num center">${idx + 1}</td>
        <td class="left">${escapeHtml(item.nama_pemegang_saham || '')}</td>
        <td class="left">${escapeHtml(item.alamat || '')}</td>
        <td class="center mono">${escapeHtml(item.npwp || '')}</td>
        <td class="left">${escapeHtml((item.jabatan_1 || '').trim())}</td>
        <td class="right num">${escapeHtml(formatAhuInt(item.jumlah_saham_1))}</td>
        <td class="right num">${escapeHtml(formatAhuInt(item.nilai_modal_1))}</td>
        <td class="right num">${escapeHtml(formatAhuPctDisplay(item.persentase_1))}</td>
        <td class="left">${escapeHtml((item.jabatan_2 || '').trim())}</td>
        <td class="right num">${escapeHtml(formatAhuInt(item.jumlah_saham_2))}</td>
        <td class="right num">${escapeHtml(formatAhuInt(item.nilai_modal_2))}</td>
        <td class="right num">${escapeHtml(formatAhuPctDisplay(item.persentase_2))}</td>
      </tr>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(tableTitle)}</title>
  <style>
    @page { size: A4 landscape; margin: 12mm; }
    * { box-sizing: border-box; }
    body {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10pt;
      line-height: 1.15;
      color: #000;
      margin: 0;
      padding: 8px;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    h1 {
      text-align: center;
      font-size: 12pt;
      font-weight: 700;
      margin: 0 0 14px 0;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      table-layout: auto;
      font-size: 9pt;
    }
    th, td {
      border: 1px solid #000;
      padding: 5px 6px;
      vertical-align: middle;
    }
    th {
      font-weight: 400;
      text-align: center;
      background: #fff;
    }
    .left { text-align: left; }
    .center { text-align: center; }
    .right { text-align: right; }
    .num { font-variant-numeric: tabular-nums; }
    .mono { font-family: 'Courier New', Courier, monospace; font-size: 8.5pt; }
    tr.highlight-menyerahkan td {
      background: #fee2e2 !important;
      color: #000 !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    tr.highlight-menerima td {
      background: #dcfce7 !important;
      color: #000 !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    tr.highlight-row td {
      background: #fef3c7 !important;
      color: #000 !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    tr.total-row td {
      font-weight: 700;
    }
  </style>
</head>
<body>
  <h1>${escapeHtml(tableTitle)}</h1>
  <table>
    <thead>
      <tr>
        <th rowspan="3" style="width:32px;">No</th>
        <th rowspan="3">Nama<br/>Pemegang<br/>Saham</th>
        <th rowspan="3">Alamat</th>
        <th rowspan="3">NPWP</th>
        <th colspan="4">${escapeHtml(akta1GroupTitle)}</th>
        <th colspan="4">${escapeHtml(akta2GroupTitle)}</th>
      </tr>
      <tr>
        <th colspan="4">${escapeHtml(akta1DateDisplay)}</th>
        <th colspan="4">${escapeHtml(akta2DateDisplay)}</th>
      </tr>
      <tr>
        <th>Jabatan</th>
        <th>Jml<br/>Saham<br/>(Lembar)</th>
        <th>Modal<br/>Disetor<br/>(Rp)</th>
        <th>%</th>
        <th>Jabatan</th>
        <th>Jml<br/>Saham<br/>(Lembar)</th>
        <th>Modal<br/>Disetor<br/>(Rp)</th>
        <th>%</th>
      </tr>
    </thead>
    <tbody>
      ${bodyRowsHtml}
      <tr class="total-row">
        <td colspan="4" class="center">Total</td>
        <td></td>
        <td class="right num">${escapeHtml(formatAhuInt(totals.totalSaham1))}</td>
        <td class="right num">${escapeHtml(formatAhuInt(totals.totalModal1))}</td>
        <td class="right num">${escapeHtml(formatAhuPctDisplay(totals.totalPersen1))}</td>
        <td></td>
        <td class="right num">${escapeHtml(formatAhuInt(totals.totalSaham2))}</td>
        <td class="right num">${escapeHtml(formatAhuInt(totals.totalModal2))}</td>
        <td class="right num">${escapeHtml(formatAhuPctDisplay(totals.totalPersen2))}</td>
      </tr>
    </tbody>
  </table>
</body>
</html>`;
}

export interface LpnAhuTableRow {
  no: number;
  nama: string;
  alamat: string;
  npwp: string;
  jabatan1: string;
  saham1: string;
  modal1: string;
  persen1: string;
  jabatan2: string;
  saham2: string;
  modal2: string;
  persen2: string;
  isHighlighted: boolean;
  highlightRole: ResolvedAhuHighlightKind;
}

export interface LpnAhuTableModel {
  title: string;
  akta1GroupTitle: string;
  akta1DateDisplay: string;
  akta2GroupTitle: string;
  akta2DateDisplay: string;
  rows: LpnAhuTableRow[];
  totalSaham1: string;
  totalModal1: string;
  totalPersen1: string;
  totalSaham2: string;
  totalModal2: string;
  totalPersen2: string;
}

/**
 * Menyusun model tabel 12 kolom Data AHU untuk ditampilkan pada LPn Bagian II.A
 * (Pratinjau, Cetak/PDF, dan Word .docx). Mengembalikan null bila belum ada baris
 * pemegang saham yang bermakna agar LPn tetap bersih tanpa tabel kosong.
 */
export function buildLpnAhuTableModel(
  ahuData?: AhuTransactionData,
  companyName?: string
): LpnAhuTableModel | null {
  if (!ahuData || !Array.isArray(ahuData.shareholders) || ahuData.shareholders.length === 0) {
    return null;
  }

  const validRows = ahuData.shareholders.filter((row) => {
    const hasText =
      (row.nama_pemegang_saham || '').trim().length > 0 ||
      (row.alamat || '').trim().length > 0 ||
      (row.npwp || '').trim().length > 0 ||
      (row.jabatan_1 || '').trim().length > 0 ||
      (row.jabatan_2 || '').trim().length > 0;
    const hasNumbers =
      (Number(row.jumlah_saham_1) || 0) > 0 ||
      (Number(row.nilai_modal_1) || 0) > 0 ||
      (Number(row.jumlah_saham_2) || 0) > 0 ||
      (Number(row.nilai_modal_2) || 0) > 0;
    return hasText || hasNumbers;
  });

  if (validRows.length === 0) return null;

  const akta1GroupTitle = buildAktaGroupTitle(ahuData.nomorAkta1, 1);
  const akta2GroupTitle = buildAktaGroupTitle(ahuData.nomorAkta2, 2);
  const akta1DateDisplay = formatAktaDateIndonesian(ahuData.tanggalAkta1) || '-';
  const akta2DateDisplay = formatAktaDateIndonesian(ahuData.tanggalAkta2) || '-';
  const totals = computeSingleSourceTotals(validRows, akta1GroupTitle, akta2GroupTitle);

  return {
    title: buildAhuTableTitle(companyName),
    akta1GroupTitle,
    akta1DateDisplay,
    akta2GroupTitle,
    akta2DateDisplay,
    rows: validRows.map((item, idx) => {
      const highlightRole = resolveAhuRowHighlightKind(item);
      return {
        no: idx + 1,
        nama: (item.nama_pemegang_saham || '').trim(),
        alamat: (item.alamat || '').trim(),
        npwp: (item.npwp || '').trim(),
        jabatan1: (item.jabatan_1 || '').trim(),
        saham1: formatAhuInt(item.jumlah_saham_1),
        modal1: formatAhuInt(item.nilai_modal_1),
        persen1: formatAhuPctDisplay(item.persentase_1),
        jabatan2: (item.jabatan_2 || '').trim(),
        saham2: formatAhuInt(item.jumlah_saham_2),
        modal2: formatAhuInt(item.nilai_modal_2),
        persen2: formatAhuPctDisplay(item.persentase_2),
        isHighlighted: highlightRole !== null,
        highlightRole,
      };
    }),
    totalSaham1: formatAhuInt(totals.totalSaham1),
    totalModal1: formatAhuInt(totals.totalModal1),
    totalPersen1: formatAhuPctDisplay(totals.totalPersen1),
    totalSaham2: formatAhuInt(totals.totalSaham2),
    totalModal2: formatAhuInt(totals.totalModal2),
    totalPersen2: formatAhuPctDisplay(totals.totalPersen2),
  };
}

export interface AhuShareholderDelta {
  name: string;
  shares1: number;
  shares2: number;
  pct1: number;
  pct2: number;
  deltaShares: number;
  modal1: number;
  modal2: number;
}

export interface AhuLpnSummary {
  hasMeaningfulData: boolean;
  akta1Prose: string;
  akta2Prose: string;
  hasBothDeeds: boolean;
  totals: AhuComputedTotals;
  activeAkta1Count: number;
  activeAkta2Count: number;
  reducingParties: AhuShareholderDelta[];
  increasingParties: AhuShareholderDelta[];
  postChangeShareholders: AhuShareholderDelta[];
  topPostShareholder: AhuShareholderDelta | null;
  isControllingShareholderPresent: boolean;
  hasCrossExistingAffiliation: boolean;
  hasSharedAddressIndication: boolean;
  selectedRelatedPartyBases: AhuRelatedPartyBasis[];
  relatedPartyPhrase: string;
  relatedPartyNotes: string;
  ahuMetadata?: AhuLegalMetadata;
}

function joinIndonesianList(items: string[]): string {
  const clean = items.filter(Boolean);
  if (clean.length === 0) return '';
  if (clean.length === 1) return clean[0];
  if (clean.length === 2) return `${clean[0]} dan ${clean[1]}`;
  return `${clean.slice(0, -1).join(', ')}, serta ${clean[clean.length - 1]}`;
}

function resolveEffectivePct(
  explicitPct: number | string,
  shares: number,
  totalShares: number
): number {
  const parsed = parseAhuPercentageNumber(explicitPct);
  if (parsed > 0) return parsed;
  if (shares > 0 && totalShares > 0) {
    return calculatePreciseCeilingPercentage(shares, totalShares);
  }
  return 0;
}

/**
 * Meringkas data transaksi AHU secara deterministik untuk narasi LPn Bagian II.A dan III.D
 * secara saling melengkapi (tidak redundan) serta mengaitkan unsur hubungan istimewa.
 */
export function analyzeAhuForLpn(ahuData?: AhuTransactionData): AhuLpnSummary | null {
  if (!ahuData || !Array.isArray(ahuData.shareholders)) return null;

  const validRows = ahuData.shareholders.filter((row) => {
    const hasName = (row.nama_pemegang_saham || '').trim().length > 0;
    const hasNumbers =
      (Number(row.jumlah_saham_1) || 0) > 0 ||
      (Number(row.nilai_modal_1) || 0) > 0 ||
      (Number(row.jumlah_saham_2) || 0) > 0 ||
      (Number(row.nilai_modal_2) || 0) > 0;
    return hasName || hasNumbers;
  });

  if (validRows.length === 0) return null;

  const akta1Prose = buildAktaProseLabel(
    ahuData.nomorAkta1,
    ahuData.tanggalAkta1,
    'akta sebelum perubahan'
  );
  const akta2Prose = buildAktaProseLabel(
    ahuData.nomorAkta2,
    ahuData.tanggalAkta2,
    'akta saat perubahan'
  );

  const totals = computeSingleSourceTotals(validRows, akta1Prose, akta2Prose);
  if (!totals.hasDataAkta1 && !totals.hasDataAkta2) return null;

  const deltas: AhuShareholderDelta[] = validRows.map((row, idx) => {
    const s1 = Number(row.jumlah_saham_1) || 0;
    const s2 = Number(row.jumlah_saham_2) || 0;
    const m1 = Number(row.nilai_modal_1) || 0;
    const m2 = Number(row.nilai_modal_2) || 0;
    return {
      name: (row.nama_pemegang_saham || '').trim() || `Pemegang Saham ${idx + 1}`,
      shares1: s1,
      shares2: s2,
      pct1: resolveEffectivePct(row.persentase_1, s1, totals.totalSaham1),
      pct2: resolveEffectivePct(row.persentase_2, s2, totals.totalSaham2),
      deltaShares: s2 - s1,
      modal1: m1,
      modal2: m2,
    };
  });

  const activeAkta1 = deltas.filter((d) => d.shares1 > 0 || d.modal1 > 0);
  const activeAkta2 = deltas.filter((d) => d.shares2 > 0 || d.modal2 > 0);
  const postChangeShareholders = (activeAkta2.length > 0 ? activeAkta2 : activeAkta1)
    .slice()
    .sort((a, b) => (b.pct2 || b.pct1) - (a.pct2 || a.pct1));

  const reducingParties = deltas
    .filter((d) => d.deltaShares < 0)
    .sort((a, b) => a.deltaShares - b.deltaShares);
  const increasingParties = deltas
    .filter((d) => d.deltaShares > 0)
    .sort((a, b) => b.deltaShares - a.deltaShares);

  const topPostShareholder = postChangeShareholders[0] ?? null;
  const topPct = topPostShareholder
    ? activeAkta2.length > 0
      ? topPostShareholder.pct2
      : topPostShareholder.pct1
    : 0;
  const isControllingShareholderPresent = topPct > 50;

  // Indikasi objektif keterkaitan dari data AHU:
  // 1) Pengalihan melibatkan pihak yang sama-sama sudah tercatat sebagai pemegang saham (afiliasi/kepemilikan >= 25%)
  const hasCrossExistingAffiliation =
    increasingParties.some((p) => p.shares1 > 0) ||
    deltas.some((d) => Math.max(d.pct1, d.pct2) >= 25);

  // 2) Kesamaan alamat domisili antar lebih dari satu pemegang saham (indikasi hubungan keluarga/penguasaan)
  const addressCounts = new Map<string, number>();
  for (const r of validRows) {
    const normAddr = (r.alamat || '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (normAddr.length >= 8) {
      addressCounts.set(normAddr, (addressCounts.get(normAddr) ?? 0) + 1);
    }
  }
  const hasSharedAddressIndication = Array.from(addressCounts.values()).some((cnt) => cnt >= 2);

  const selectedRelatedPartyBases: AhuRelatedPartyBasis[] = Array.isArray(
    ahuData.relatedPartyBases
  )
    ? ahuData.relatedPartyBases.filter(
        (b): b is AhuRelatedPartyBasis =>
          b === 'kepemilikan' || b === 'penguasaan' || b === 'hubungan_keluarga'
      )
    : [];

  const basisLabelMap: Record<AhuRelatedPartyBasis, string> = {
    kepemilikan: 'hubungan kepemilikan atau penyertaan modal',
    penguasaan: 'hubungan penguasaan manajemen atau operasional',
    hubungan_keluarga: 'hubungan keluarga sedarah maupun semenda',
  };

  const relatedPartyPhrase =
    selectedRelatedPartyBases.length > 0
      ? joinIndonesianList(selectedRelatedPartyBases.map((b) => basisLabelMap[b]))
      : 'hubungan kepemilikan, penguasaan, maupun hubungan keluarga';

  return {
    hasMeaningfulData: true,
    akta1Prose,
    akta2Prose,
    hasBothDeeds: totals.hasDataAkta1 && totals.hasDataAkta2,
    totals,
    activeAkta1Count: activeAkta1.length,
    activeAkta2Count: activeAkta2.length,
    reducingParties,
    increasingParties,
    postChangeShareholders,
    topPostShareholder,
    isControllingShareholderPresent,
    hasCrossExistingAffiliation,
    hasSharedAddressIndication,
    selectedRelatedPartyBases,
    relatedPartyPhrase,
    relatedPartyNotes: (ahuData.relatedPartyNotes || '').trim(),
    ahuMetadata: ahuData.ahuMetadata,
  };
}

// ============================================================================
// SINGLE-FILE AHU JSON LOADER & VALUATION YEAR (T) DEED RECOMMENDATION
// ============================================================================

export interface ParsedAhuShareholderEntry {
  nama: string;
  alamat: string;
  npwp: string;
  jabatan: string;
  jumlahSaham: number | '';
  nilaiModal: number | '';
  persentase: number | string;
  /** Kunci identitas opsional dari parser AHU (mencegah tabrakan NPWP keluarga suami-istri) */
  canonicalKey?: string;
  nik?: string;
}

export interface ParsedAhuDeedOption {
  id: string;
  nomorAkta: string;
  tanggalAkta: string;
  year: number | null;
  sortTimestamp: number;
  eventLabel: string;
  shareholders: ParsedAhuShareholderEntry[];
  /** Metadata tambahan dari engine AHU Analyzer (in-memory untuk sesi pemilihan akta) */
  txNumber?: number;
  nomorSk?: string;
  tanggalSk?: string;
  namaNotaris?: string;
  hargaPerLembar?: number;
  modalDisetorTotal?: number;
  hasShareMutationFromPrev?: boolean;
  mutationSummary?: string;
  ahuTransaction?: AhuTransaction;
}

export interface ParsedAhuJsonResult {
  sourceFilename: string;
  companyName: string;
  sourceFormat: 'ahu_official' | 'bizval_legacy';
  deeds: ParsedAhuDeedOption[];
  warnings: string[];
  /** Profil AHU lengkap & analisis hubungan istimewa (in-memory, tidak disimpan mentah ke localStorage) */
  ahuProfile?: AhuCompanyProfile;
  specialRelationshipReport?: SpecialRelationshipReport;
}

export interface AhuYearRecommendation {
  valuationYear: number;
  recommendedAkta1Id: string | null;
  recommendedAkta2Id: string | null;
  matchType: 'exact' | 'nearest' | 'fallback';
  nearestYearDiff: number | null;
  recommendedYear: number | null;
  reason: string;
}

export interface AhuTransferorCandidate {
  id: string;
  nama: string;
  npwp: string;
  alamat: string;
  deltaShares: number;
  sharesBefore: number;
  sharesAfter: number;
  isCorporate: boolean;
}

export interface AhuIdentitySyncPayload {
  companyName?: string;
  npwp?: string;
  address?: string;
  legalEntityType?: CompanyMetadata['legalEntityType'];
  transactionDateDdMmYyyy?: string;
  totalSharesOutstanding?: number;
  parValuePerShare?: number;
  sharesOwnedOrTransferred?: number;
  transferor?: AhuTransferorCandidate | null;
  transferorCandidates: AhuTransferorCandidate[];
}

function isRecordObj(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function pickString(obj: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim()) {
      return val.trim();
    }
    if (typeof val === 'number' && Number.isFinite(val)) {
      return String(val);
    }
  }
  return '';
}

function pickFirstArray(obj: Record<string, unknown>, keys: string[]): unknown[] | null {
  for (const key of keys) {
    const val = obj[key];
    if (Array.isArray(val) && val.length > 0) {
      return val;
    }
  }
  return null;
}

function parseAhuNumericField(raw: unknown): number | '' {
  if (raw === '' || raw === null || raw === undefined) return '';
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0) return '';
    return Math.round(raw);
  }
  let text = String(raw)
    .trim()
    .replace(/^rp\.?\s*/i, '')
    .replace(/\b(lembar|lbr|saham|rupiah|idr)\b/gi, '')
    .trim();
  if (!text || text === '-' || text === '0') return '';

  // Format Indonesia: 1.500.000 atau 1.500.000,00
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(text)) {
    text = text.replace(/,\d+$/, '').replace(/\./g, '');
  } else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(text)) {
    // Format Inggris: 1,500,000 atau 1,500,000.00
    text = text.replace(/\.\d+$/, '').replace(/,/g, '');
  } else if (/^\d+[.,]\d{1,2}$/.test(text)) {
    text = text.replace(/[.,]\d+$/, '');
  } else {
    text = text.replace(/[^0-9]/g, '');
  }

  if (!text) return '';
  const parsed = Number(text);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : '';
}

function parseAhuDateAndYear(
  rawDate: string,
  explicitYear?: unknown
): { year: number | null; sortTimestamp: number; formattedDate: string } {
  const clean = (rawDate || '').trim();
  let year: number | null = null;
  let monthIdx = 0;
  let day = 1;
  let formattedDate = clean;

  // ISO yyyy-mm-dd (opsional dengan T...)
  const isoMatch = clean.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]) - 1;
    const d = Number(isoMatch[3]);
    if (y >= 1900 && y <= 2100 && m >= 0 && m <= 11 && d >= 1 && d <= 31) {
      year = y;
      monthIdx = m;
      day = d;
      formattedDate = `${String(d).padStart(2, '0')} ${ID_MONTHS[m]} ${y}`;
    }
  }

  // dd/mm/yyyy atau dd-mm-yyyy
  if (year === null) {
    const dmyMatch = clean.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (dmyMatch) {
      const d = Number(dmyMatch[1]);
      const m = Number(dmyMatch[2]) - 1;
      const y = Number(dmyMatch[3]);
      if (y >= 1900 && y <= 2100 && m >= 0 && m <= 11 && d >= 1 && d <= 31) {
        year = y;
        monthIdx = m;
        day = d;
        formattedDate = `${String(d).padStart(2, '0')} ${ID_MONTHS[m]} ${y}`;
      }
    }
  }

  // "01 Januari 2024" atau "1 Agu 2024"
  if (year === null) {
    const textMatch = clean.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
    if (textMatch) {
      const d = Number(textMatch[1]);
      const mKey = textMatch[2].toLowerCase();
      const y = Number(textMatch[3]);
      const mIdx = MONTH_ALIAS_MAP[mKey];
      if (mIdx !== undefined && y >= 1900 && y <= 2100 && d >= 1 && d <= 31) {
        year = y;
        monthIdx = mIdx;
        day = d;
        formattedDate = `${String(d).padStart(2, '0')} ${ID_MONTHS[mIdx]} ${y}`;
      }
    }
  }

  // Fallback year from string or explicitYear
  if (year === null) {
    const yrFromExplicit =
      typeof explicitYear === 'number'
        ? explicitYear
        : typeof explicitYear === 'string'
          ? Number(explicitYear.match(/(?:19|20)\d{2}/)?.[0] ?? '')
          : NaN;
    if (Number.isInteger(yrFromExplicit) && yrFromExplicit >= 1900 && yrFromExplicit <= 2100) {
      year = yrFromExplicit;
    } else {
      const yrInDate = clean.match(/\b((?:19|20)\d{2})\b/);
      if (yrInDate) {
        year = Number(yrInDate[1]);
      }
    }
  }

  const sortTimestamp =
    year !== null ? Date.UTC(year, monthIdx, day) : 0;

  return {
    year,
    sortTimestamp,
    formattedDate: formattedDate ? formatAktaDateIndonesian(formattedDate) : '',
  };
}

function normalizeNpwpDigits(npwp: string): string {
  const digits = (npwp || '').replace(/\D/g, '');
  if (digits.length >= 15 && !/^0+$/.test(digits)) {
    return digits;
  }
  return '';
}

function normalizePersonKey(name: string): string {
  const fromAnalyzer = normalizeEntityKey(name || '');
  if (fromAnalyzer && fromAnalyzer !== 'ENTITAS_TANPA_NAMA') {
    return fromAnalyzer
      .toLowerCase()
      .replace(
        /\b(sdr\.?|bpk\.?|ibu|prof\.?|s\.?h\.?|s\.?e\.?|m\.?m\.?|m\.?ba\.?)\b/gi,
        ' '
      )
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  return (name || '')
    .toLowerCase()
    .replace(
      /\b(tuan|nyonya|nona|tn\.?|ny\.?|nn\.?|sdr\.?|bpk\.?|ibu|hj\.?|h\.?|dr\.?|ir\.?|prof\.?|s\.?h\.?|s\.?e\.?|m\.?m\.?|m\.?ba\.?)\b/gi,
      ' '
    )
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanAhuDashString(val?: string | null): string {
  const trimmed = (val || '').trim();
  return !trimmed || trimmed === '-' ? '' : trimmed;
}

function composeAhuCompanyAddress(profile: AhuCompanyProfile): string {
  const parts = [
    cleanAhuDashString(profile.jalan),
    cleanAhuDashString(profile.kelurahan) ? `Kel. ${cleanAhuDashString(profile.kelurahan)}` : '',
    cleanAhuDashString(profile.kecamatan) ? `Kec. ${cleanAhuDashString(profile.kecamatan)}` : '',
    cleanAhuDashString(profile.kabupaten),
    cleanAhuDashString(profile.provinsi),
  ].filter(Boolean);
  return parts.join(', ');
}

function formatAhuDateToDdMmYyyy(rawDate: string): string {
  const clean = (rawDate || '').trim();
  if (!clean || clean === '-') return '';

  const isoMatch = clean.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[3].padStart(2, '0')}/${isoMatch[2].padStart(2, '0')}/${isoMatch[1]}`;
  }

  const dmyMatch = clean.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyMatch) {
    return `${dmyMatch[1].padStart(2, '0')}/${dmyMatch[2].padStart(2, '0')}/${dmyMatch[3]}`;
  }

  const textMatch = clean.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (textMatch) {
    const mIdx = MONTH_ALIAS_MAP[textMatch[2].toLowerCase()];
    if (mIdx !== undefined) {
      return `${textMatch[1].padStart(2, '0')}/${String(mIdx + 1).padStart(2, '0')}/${textMatch[3]}`;
    }
  }
  return '';
}

function buildDeedOptionsFromOfficialAhuProfile(
  profile: AhuCompanyProfile
): ParsedAhuDeedOption[] {
  const comparisonByToTx = new Map(
    profile.sequentialComparisons.map((c) => [c.toTx.txNumber, c])
  );

  const deeds: ParsedAhuDeedOption[] = [];

  for (const tx of profile.transactions) {
    const deedDateInfo = resolveTransactionDeedDate(tx);
    const rawDateCandidate =
      cleanAhuDashString(deedDateInfo.tanggalAktaRaw) ||
      cleanAhuDashString(tx.tanggalSk);
    const parsedDate = parseAhuDateAndYear(
      rawDateCandidate,
      deedDateInfo.tahunAkta !== '-' ? deedDateInfo.tahunAkta : tx.tahunSk
    );

    // Filter ke pemegang saham (jumlahLembar > 0 atau totalNilai > 0) untuk tabel 12 kolom Bizval.
    // Pengurus tanpa saham tetap dipertahankan di `profile` untuk analisis Hubungan Istimewa Pasal 18(4).
    const shareholderRecords = tx.records.filter(
      (r) => r.jumlahLembar > 0 || r.totalNilai > 0
    );
    const effectiveRecords =
      shareholderRecords.length > 0 ? shareholderRecords : tx.records;

    if (effectiveRecords.length === 0) continue;

    const shareholders: ParsedAhuShareholderEntry[] = effectiveRecords.map((r) => ({
      nama: cleanAhuDashString(r.nama),
      alamat: cleanAhuDashString(r.alamat),
      npwp: cleanAhuDashString(r.npwp),
      jabatan: cleanAhuDashString(r.jabatan),
      jumlahSaham: r.jumlahLembar > 0 ? Math.round(r.jumlahLembar) : '',
      nilaiModal: r.totalNilai > 0 ? Math.round(r.totalNilai) : '',
      persentase: r.persentase > 0 ? Math.round(r.persentase * 100) / 100 : '',
      canonicalKey: r.canonicalKey,
      nik: cleanAhuDashString(r.nik) || undefined,
    }));

    const nomorAkta = cleanAhuDashString(deedDateInfo.nomorAkta);
    const nomorSk = cleanAhuDashString(tx.nomorSk);
    const tanggalSk = formatAktaDateIndonesian(cleanAhuDashString(tx.tanggalSk)) || cleanAhuDashString(tx.tanggalSk);
    const namaNotaris =
      cleanAhuDashString(tx.aktaList[0]?.namaNotaris) ||
      cleanAhuDashString(tx.namaNotaris);
    const comp = comparisonByToTx.get(tx.txNumber);

    deeds.push({
      id: `ahu-tx-${tx.txNumber}-${parsedDate.year ?? 'ny'}-${nomorAkta || tx.idTransaksi}`,
      nomorAkta,
      tanggalAkta: parsedDate.formattedDate || cleanAhuDashString(rawDateCandidate),
      year: parsedDate.year,
      sortTimestamp: parsedDate.sortTimestamp || deedDateInfo.timestampAkta || tx.timestamp,
      eventLabel: cleanAhuDashString(tx.tipePerubahan) || nomorSk,
      shareholders,
      txNumber: tx.txNumber,
      nomorSk,
      tanggalSk,
      namaNotaris,
      hargaPerLembar: tx.hargaPerLembar > 0 ? tx.hargaPerLembar : profile.hargaPerLembar,
      modalDisetorTotal: tx.modalDisetorTotal > 0 ? tx.modalDisetorTotal : tx.totalNilaiSaham,
      hasShareMutationFromPrev: Boolean(comp?.hasShareChange),
      mutationSummary: comp?.hasShareChange ? comp.eventTitle : undefined,
      ahuTransaction: tx,
    });
  }

  return deeds;
}

function mergeJabatanStrings(a: string, b: string): string {
  const parts = [...(a || '').split('/'), ...(b || '').split('/')]
    .map((s) => s.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const p of parts) {
    const k = p.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      unique.push(p);
    }
  }
  return unique.join(' / ');
}

function extractShareholdersFromDeedRecord(record: Record<string, unknown>): ParsedAhuShareholderEntry[] {
  // 1) Kumpulkan peta jabatan dari daftar pengurus (bila terpisah di JSON AHU)
  const roleByName = new Map<string, string>();
  const roleByNpwp = new Map<string, string>();

  const collectOfficers = (list: unknown[] | null, fallbackRole?: string) => {
    if (!list) return;
    for (const item of list) {
      if (!isRecordObj(item)) continue;
      const nama = pickString(item, [
        'nama',
        'nama_pengurus',
        'nama_lengkap',
        'name',
        'full_name',
        'nama_pemegang_saham',
      ]);
      const npwp = pickString(item, ['npwp', 'nik_npwp', 'npwp_nik', 'tax_id']);
      const role =
        pickString(item, ['jabatan', 'kedudukan', 'role', 'posisi', 'position', 'status']) ||
        fallbackRole ||
        '';
      if (!role) continue;
      const nKey = normalizePersonKey(nama);
      if (nKey) {
        roleByName.set(nKey, mergeJabatanStrings(roleByName.get(nKey) || '', role));
      }
      const npwpKey = normalizeNpwpDigits(npwp);
      if (npwpKey) {
        roleByNpwp.set(npwpKey, mergeJabatanStrings(roleByNpwp.get(npwpKey) || '', role));
      }
    }
  };

  collectOfficers(
    pickFirstArray(record, [
      'pengurus',
      'direksi_komisaris',
      'susunan_pengurus',
      'pengurus_dan_pengawas',
      'manajemen',
      'board',
      'officers',
    ])
  );
  collectOfficers(pickFirstArray(record, ['direksi', 'directors']), 'Direktur');
  collectOfficers(pickFirstArray(record, ['komisaris', 'commissioners']), 'Komisaris');

  // 2) Ekstrak daftar pemegang saham (atau daftar pihak terpadu)
  const rawShareholders = pickFirstArray(record, [
    'pemegang_saham',
    'daftar_pemegang_saham',
    'shareholders',
    'susunan_pemegang_saham',
    'komposisi_saham',
    'pemilik_saham',
    'saham',
    'pengurus_dan_pemegang_saham',
    'pihak',
    'entities',
    'members',
  ]);

  if (!rawShareholders) return [];

  const mergedOrder: string[] = [];
  const mergedMap = new Map<string, ParsedAhuShareholderEntry>();

  for (const rawItem of rawShareholders) {
    if (!isRecordObj(rawItem)) continue;

    const nama = pickString(rawItem, [
      'nama_pemegang_saham',
      'nama',
      'name',
      'nama_lengkap',
      'full_name',
      'pihak',
      'pemegang_saham',
      'entitas',
    ]);
    const alamat = pickString(rawItem, [
      'alamat',
      'address',
      'domisili',
      'alamat_lengkap',
      'alamat_domisili',
    ]);
    const npwp = pickString(rawItem, ['npwp', 'nik_npwp', 'npwp_nik', 'tax_id', 'identitas']);
    const rawJabatan = pickString(rawItem, [
      'jabatan',
      'kedudukan',
      'role',
      'posisi',
      'position',
      'status_pengurus',
    ]);

    const jumlahSaham = parseAhuNumericField(
      rawItem.jumlah_saham ??
        rawItem.jml_saham ??
        rawItem.lembar_saham ??
        rawItem.jumlah_lembar ??
        rawItem.jumlah_lembar_saham ??
        rawItem.total_saham ??
        rawItem.saham ??
        rawItem.shares ??
        rawItem.qty
    );

    let nilaiModal = parseAhuNumericField(
      rawItem.nilai_modal ??
        rawItem.modal_disetor ??
        rawItem.total_modal ??
        rawItem.nilai_nominal ??
        rawItem.total_nominal ??
        rawItem.nominal ??
        rawItem.nilai_saham ??
        rawItem.total_nilai ??
        rawItem.nilai ??
        rawItem.capital ??
        rawItem.paid_in_capital
    );

    if (nilaiModal === '' && jumlahSaham !== '') {
      const unitNominal = parseAhuNumericField(
        rawItem.harga_saham ?? rawItem.nominal_per_saham ?? rawItem.par_value ?? rawItem.harga_per_lembar
      );
      if (unitNominal !== '') {
        nilaiModal = jumlahSaham * unitNominal;
      }
    }

    const rawPersen =
      rawItem.persentase ??
      rawItem.persen ??
      rawItem.percentage ??
      rawItem.porsi ??
      rawItem.kepemilikan_persen ??
      '';
    const parsedPct = parseAhuPercentageNumber(
      typeof rawPersen === 'number' || typeof rawPersen === 'string' ? rawPersen : ''
    );

    // Lewati entri murni kosong atau pengurus tanpa nama & tanpa saham
    if (!nama && jumlahSaham === '' && nilaiModal === '') continue;
    // Jika berasal dari array terpadu (pengurus_dan_pemegang_saham), hanya ambil jika memiliki saham/modal/persentase atau dari array pemegang_saham eksplisit
    const isFromExplicitShareholderKey = Boolean(
      record.pemegang_saham ||
        record.daftar_pemegang_saham ||
        record.shareholders ||
        record.susunan_pemegang_saham ||
        record.komposisi_saham ||
        record.pemilik_saham ||
        record.saham
    );
    if (!isFromExplicitShareholderKey && jumlahSaham === '' && nilaiModal === '' && parsedPct <= 0) {
      // Tetap simpan jabatannya ke peta role bila nanti muncul sebagai pemegang saham
      if (nama && rawJabatan) {
        const nk = normalizePersonKey(nama);
        if (nk) roleByName.set(nk, mergeJabatanStrings(roleByName.get(nk) || '', rawJabatan));
      }
      continue;
    }

    const npwpKey = normalizeNpwpDigits(npwp);
    const nameKey = normalizePersonKey(nama);
    // Prioritaskan nama (bukan NPWP) karena di Indonesia pasangan suami-istri dapat berbagi NPWP keluarga yang sama (Pasal 8 UU PPh)
    const officerRole =
      (nameKey ? roleByName.get(nameKey) : '') ||
      (!nameKey && npwpKey ? roleByNpwp.get(npwpKey) : '') ||
      '';
    const finalJabatan = mergeJabatanStrings(rawJabatan, officerRole);

    const dedupeKey = nameKey
      ? `name:${nameKey}`
      : npwpKey
        ? `npwp:${npwpKey}`
        : `row:${mergedOrder.length}`;
    const existing = mergedMap.get(dedupeKey);
    if (existing) {
      existing.alamat = existing.alamat || alamat;
      existing.npwp = existing.npwp || npwp;
      existing.jabatan = mergeJabatanStrings(existing.jabatan, finalJabatan);
      const sSum = (Number(existing.jumlahSaham) || 0) + (Number(jumlahSaham) || 0);
      const mSum = (Number(existing.nilaiModal) || 0) + (Number(nilaiModal) || 0);
      existing.jumlahSaham = sSum > 0 ? sSum : '';
      existing.nilaiModal = mSum > 0 ? mSum : '';
      if (parsedPct > 0) {
        const prevPct = parseAhuPercentageNumber(existing.persentase);
        existing.persentase = Math.round((prevPct + parsedPct) * 100) / 100;
      }
    } else {
      mergedOrder.push(dedupeKey);
      mergedMap.set(dedupeKey, {
        nama: nama || `Pemegang Saham ${mergedOrder.length}`,
        alamat,
        npwp,
        jabatan: finalJabatan,
        jumlahSaham,
        nilaiModal,
        persentase: parsedPct > 0 ? Math.round(parsedPct * 100) / 100 : '',
      });
    }
  }

  return mergedOrder.map((k) => mergedMap.get(k)!);
}

function buildDeedOptionFromRecord(
  record: Record<string, unknown>,
  idx: number,
  fallbackYearKey?: string
): ParsedAhuDeedOption | null {
  const nestedAkta = isRecordObj(record.akta) ? record.akta : null;
  const nomorAkta =
    pickString(record, [
      'nomor_akta',
      'no_akta',
      'akta_no',
      'nomorAkta',
      'akta_nomor',
      'nomor',
      'no',
    ]) || (nestedAkta ? pickString(nestedAkta, ['nomor', 'no', 'nomor_akta', 'no_akta']) : '');

  const rawTanggal =
    pickString(record, [
      'tanggal_akta',
      'tgl_akta',
      'akta_tanggal',
      'tanggalAkta',
      'tanggal',
      'tgl',
      'date',
      'tanggal_sk',
      'tgl_sk',
      'tanggal_pengesahan',
    ]) || (nestedAkta ? pickString(nestedAkta, ['tanggal', 'tgl', 'tanggal_akta', 'date']) : '');

  const explicitYear =
    record.tahun_akta ??
    record.tahun ??
    record.year ??
    record.periode ??
    (nestedAkta ? nestedAkta.tahun ?? nestedAkta.year : undefined) ??
    fallbackYearKey;

  const { year, sortTimestamp, formattedDate } = parseAhuDateAndYear(rawTanggal, explicitYear);
  const eventLabel = pickString(record, [
    'jenis_perubahan',
    'jenis_transaksi',
    'perihal',
    'keterangan',
    'kategori',
    'event_type',
    'title',
    'label',
    'nomor_sk',
    'no_sk',
  ]);

  const shareholders = extractShareholdersFromDeedRecord(record);
  if (shareholders.length === 0) return null;

  return {
    id: `deed-${idx}-${year ?? 'ny'}-${nomorAkta || idx}`,
    nomorAkta,
    tanggalAkta: formattedDate || rawTanggal,
    year,
    sortTimestamp,
    eventLabel,
    shareholders,
  };
}

/**
 * Parser 100% lokal untuk memuat SATU file JSON AHU individu (mendukung format Ditjen AHU /
 * AHU Analyzer multi-akta lintas tahun, profil AHU satu akta, maupun JSON komparasi 2 akta).
 */
export function parseSingleAhuJsonFile(
  rawJsonText: string,
  sourceFilename: string
): ParsedAhuJsonResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJsonText);
  } catch {
    throw new Error(
      `File "${sourceFilename}" bukan dokumen JSON yang valid. Periksa kembali format file JSON AHU Anda.`
    );
  }

  const warnings: string[] = [];

  // Jalur Primer: Format resmi Ditjen AHU (payload.transaksi, pengurusDanPemegangSaham, { id, data: [...] }, aktaNotaris[], pemilikManfaat)
  if (isOfficialAhuJsonStructure(parsed)) {
    const ahuProfile = parseAhuJsonInput(rawJsonText);
    const officialDeeds = buildDeedOptionsFromOfficialAhuProfile(ahuProfile);

    if (officialDeeds.length > 0) {
      const specialRelationshipReport = analyzeSpecialRelationships(ahuProfile);
      const sortedOfficialDeeds = officialDeeds
        .map((d, originalIndex) => ({ d, originalIndex }))
        .sort((a, b) => {
          const yA = a.d.year ?? 9999;
          const yB = b.d.year ?? 9999;
          if (yA !== yB) return yA - yB;
          if (a.d.sortTimestamp !== b.d.sortTimestamp) {
            return a.d.sortTimestamp - b.d.sortTimestamp;
          }
          return (a.d.txNumber ?? a.originalIndex) - (b.d.txNumber ?? b.originalIndex);
        })
        .map((item) => item.d);

      if (sortedOfficialDeeds.some((d) => d.year === null)) {
        warnings.push(
          'Sebagian transaksi AHU tidak mencantumkan tanggal akta atau SK secara eksplisit; Anda tetap dapat memilihnya secara manual pada dropdown Akta 1 dan Akta 2.'
        );
      }

      const officialCompanyName = cleanAhuDashString(ahuProfile.nama);
      const formattedCompanyName =
        officialCompanyName &&
        !/^(pt|cv|ud|yayasan|koperasi)\b/i.test(officialCompanyName) &&
        /perseroan terbatas/i.test(ahuProfile.bentukBadan || '')
          ? `PT ${officialCompanyName}`
          : officialCompanyName;

      return {
        sourceFilename,
        companyName: formattedCompanyName,
        sourceFormat: 'ahu_official',
        deeds: sortedOfficialDeeds,
        warnings,
        ahuProfile,
        specialRelationshipReport,
      };
    }
  }

  let companyName = '';
  let root: unknown = parsed;

  // Unwrap wrapper umum (mis. project backup atau profil AHU bersarang)
  if (isRecordObj(root)) {
    companyName = pickString(root, [
      'nama_perseroan',
      'nama_perusahaan',
      'company_name',
      'companyName',
      'nama_pt',
      'nama',
    ]);

    if (isRecordObj(root.project) && isRecordObj(root.project.ahuData)) {
      if (!companyName && isRecordObj(root.project.metadata)) {
        companyName = pickString(root.project.metadata, ['companyName', 'taxpayerName']);
      }
      root = root.project.ahuData;
    } else if (isRecordObj(root.ahuData)) {
      root = root.ahuData;
    } else {
      for (const envelopeKey of ['perseroan', 'data_perseroan', 'profil', 'profile', 'company', 'result', 'payload']) {
        const inner = root[envelopeKey];
        if (isRecordObj(inner)) {
          if (!companyName) {
            companyName = pickString(inner, [
              'nama_perseroan',
              'nama_perusahaan',
              'company_name',
              'companyName',
              'nama',
            ]);
          }
          // Hanya unwrap jika inner sendiri berisi data akta atau pemegang saham
          const hasUsefulInner = [
            'riwayat_akta',
            'daftar_akta',
            'akta',
            'data_akta',
            'akta_list',
            'deeds',
            'history',
            'riwayat',
            'riwayat_perubahan',
            'histori_perubahan',
            'perubahan',
            'timeline',
            'sk_list',
            'documents',
            'records',
            'pemegang_saham',
            'daftar_pemegang_saham',
            'shareholders',
            'susunan_pemegang_saham',
          ].some((k) => inner[k] !== undefined);
          if (hasUsefulInner) {
            root = inner;
            break;
          }
        }
      }
    }
  }

  const deeds: ParsedAhuDeedOption[] = [];

  // Kasus 1: Format komparasi 2-akta internal aplikasi (nomorAkta1 / nomorAkta2 + shareholders[])
  if (
    isRecordObj(root) &&
    Array.isArray(root.shareholders) &&
    (root.nomorAkta1 !== undefined ||
      root.nomorAkta2 !== undefined ||
      root.shareholders.some(
        (row) =>
          isRecordObj(row) &&
          (row.jumlah_saham_1 !== undefined || row.jumlah_saham_2 !== undefined)
      ))
  ) {
    const rows = root.shareholders.filter(isRecordObj);
    const no1 = pickString(root, ['nomorAkta1', 'nomor_akta_1']);
    const tgl1 = pickString(root, ['tanggalAkta1', 'tanggal_akta_1']);
    const no2 = pickString(root, ['nomorAkta2', 'nomor_akta_2']);
    const tgl2 = pickString(root, ['tanggalAkta2', 'tanggal_akta_2']);

    const sh1: ParsedAhuShareholderEntry[] = [];
    const sh2: ParsedAhuShareholderEntry[] = [];

    for (const r of rows) {
      const nama = pickString(r, ['nama_pemegang_saham', 'nama', 'name']);
      const alamat = pickString(r, ['alamat', 'address']);
      const npwp = pickString(r, ['npwp']);
      const s1 = parseAhuNumericField(r.jumlah_saham_1);
      const m1 = parseAhuNumericField(r.nilai_modal_1);
      const j1 = pickString(r, ['jabatan_1', 'jabatan']);
      const p1 = parseAhuPercentageNumber((r.persentase_1 as number | string) ?? '');
      if (s1 !== '' || m1 !== '' || p1 > 0 || j1) {
        sh1.push({
          nama,
          alamat,
          npwp,
          jabatan: j1,
          jumlahSaham: s1,
          nilaiModal: m1,
          persentase: p1 > 0 ? p1 : '',
        });
      }

      const s2 = parseAhuNumericField(r.jumlah_saham_2);
      const m2 = parseAhuNumericField(r.nilai_modal_2);
      const j2 = pickString(r, ['jabatan_2', 'jabatan']);
      const p2 = parseAhuPercentageNumber((r.persentase_2 as number | string) ?? '');
      if (s2 !== '' || m2 !== '' || p2 > 0 || j2) {
        sh2.push({
          nama,
          alamat,
          npwp,
          jabatan: j2,
          jumlahSaham: s2,
          nilaiModal: m2,
          persentase: p2 > 0 ? p2 : '',
        });
      }
    }

    if (sh1.length > 0) {
      const d1 = parseAhuDateAndYear(tgl1);
      deeds.push({
        id: `deed-akta1-${d1.year ?? 'ny'}`,
        nomorAkta: no1,
        tanggalAkta: d1.formattedDate || tgl1,
        year: d1.year,
        sortTimestamp: d1.sortTimestamp,
        eventLabel: 'Akta Sebelum Perubahan',
        shareholders: sh1,
      });
    }
    if (sh2.length > 0) {
      const d2 = parseAhuDateAndYear(tgl2);
      deeds.push({
        id: `deed-akta2-${d2.year ?? 'ny'}`,
        nomorAkta: no2,
        tanggalAkta: d2.formattedDate || tgl2,
        year: d2.year,
        sortTimestamp: d2.sortTimestamp,
        eventLabel: 'Akta Saat Perubahan',
        shareholders: sh2,
      });
    }
  } else {
    // Kasus 2: Array akta (root array atau property array multi-akta)
    let rawDeedList: Array<{ record: Record<string, unknown>; yearKey?: string }> = [];

    if (Array.isArray(root)) {
      const objItems = root.filter(isRecordObj);
      // Cek apakah array langsung berisi objek pemegang saham (bukan daftar akta)
      const looksLikeDeedArray = objItems.some((item) =>
        Boolean(
          pickFirstArray(item, [
            'pemegang_saham',
            'daftar_pemegang_saham',
            'shareholders',
            'susunan_pemegang_saham',
            'komposisi_saham',
            'pemilik_saham',
            'saham',
            'pengurus_dan_pemegang_saham',
            'pihak',
          ])
        )
      );
      if (looksLikeDeedArray) {
        rawDeedList = objItems.map((record) => ({ record }));
      } else if (objItems.length > 0) {
        rawDeedList = [{ record: { pemegang_saham: objItems } }];
      }
    } else if (isRecordObj(root)) {
      const multiDeedArray = pickFirstArray(root, [
        'riwayat_akta',
        'daftar_akta',
        'akta',
        'data_akta',
        'akta_list',
        'deeds',
        'history',
        'riwayat',
        'riwayat_perubahan',
        'histori_perubahan',
        'perubahan',
        'timeline',
        'sk_list',
        'documents',
        'records',
        'items',
        'tahun_list',
        'years',
        'data',
      ]);

      if (multiDeedArray) {
        const objItems = multiDeedArray.filter(isRecordObj);
        const looksLikeDeeds = objItems.some((item) =>
          Boolean(
            pickFirstArray(item, [
              'pemegang_saham',
              'daftar_pemegang_saham',
              'shareholders',
              'susunan_pemegang_saham',
              'komposisi_saham',
              'pemilik_saham',
              'saham',
              'pengurus_dan_pemegang_saham',
              'pihak',
            ])
          )
        );
        if (looksLikeDeeds) {
          rawDeedList = objItems.map((record) => ({ record }));
        } else {
          // Array di bawah `data` ternyata langsung daftar pemegang saham
          rawDeedList = [{ record: { ...root, pemegang_saham: objItems } }];
        }
      } else {
        // Cek apakah root atau root.years adalah map bertipe { "2021": {...}, "2022": {...} }
        const yearMapCandidate = isRecordObj(root.years)
          ? root.years
          : isRecordObj(root.by_year)
            ? root.by_year
            : root;
        const yearKeys = Object.keys(yearMapCandidate).filter((k) => /^(19|20)\d{2}$/.test(k));
        if (yearKeys.length > 0) {
          for (const yk of yearKeys) {
            const val = yearMapCandidate[yk];
            if (isRecordObj(val)) {
              rawDeedList.push({ record: val, yearKey: yk });
            } else if (Array.isArray(val)) {
              for (const sub of val) {
                if (isRecordObj(sub)) {
                  rawDeedList.push({ record: sub, yearKey: yk });
                }
              }
            }
          }
        } else {
          // Kasus 3: Profil AHU tunggal (1 akta / 1 snapshot)
          rawDeedList = [{ record: root }];
        }
      }
    }

    rawDeedList.forEach(({ record, yearKey }, idx) => {
      const built = buildDeedOptionFromRecord(record, idx, yearKey);
      if (built) {
        deeds.push(built);
      }
    });
  }

  if (deeds.length === 0) {
    throw new Error(
      `Tidak ditemukan data pemegang saham / daftar akta AHU yang dapat dikenali di file "${sourceFilename}". Pastikan file JSON berasal dari data profil/riwayat akta AHU yang memuat daftar pemegang saham.`
    );
  }

  // Urutkan kronologis dari tahun/tanggal paling awal ke terbaru
  const sortedDeeds = deeds
    .map((d, originalIndex) => ({ d, originalIndex }))
    .sort((a, b) => {
      const yA = a.d.year ?? 9999;
      const yB = b.d.year ?? 9999;
      if (yA !== yB) return yA - yB;
      if (a.d.sortTimestamp !== b.d.sortTimestamp) {
        return a.d.sortTimestamp - b.d.sortTimestamp;
      }
      return a.originalIndex - b.originalIndex;
    })
    .map((item) => item.d);

  if (sortedDeeds.some((d) => d.year === null)) {
    warnings.push(
      'Sebagian entri akta tidak mencantumkan tanggal/tahun secara eksplisit; Anda tetap dapat memilihnya secara manual pada dropdown Akta 1 dan Akta 2.'
    );
  }

  return {
    sourceFilename,
    companyName,
    sourceFormat: 'bizval_legacy',
    deeds: sortedDeeds,
    warnings,
  };
}

export function formatParsedDeedOptionLabel(deed: ParsedAhuDeedOption): string {
  const txTag = deed.txNumber ? `#${deed.txNumber} · ` : '';
  const yearTag = deed.year ? `Tahun ${deed.year}` : 'Tahun tidak tercatat';
  const noPart = deed.nomorAkta
    ? /^akta\b/i.test(deed.nomorAkta)
      ? deed.nomorAkta
      : `Akta No. ${deed.nomorAkta.replace(/^(nomor|no\.?)\s*/i, '')}`
    : deed.nomorSk
      ? `SK ${deed.nomorSk}`
      : 'Akta tanpa nomor';
  const datePart = deed.tanggalAkta ? ` (${deed.tanggalAkta})` : '';
  const mutationTag = deed.hasShareMutationFromPrev ? ' [Mutasi Saham]' : '';
  const eventPart = deed.eventLabel ? ` · ${deed.eventLabel}` : '';
  return `${txTag}${yearTag} — ${noPart}${datePart}${mutationTag}${eventPart} [${deed.shareholders.length} pemegang saham]`;
}

/**
 * Memberikan rekomendasi tahun/akta AHU berdasarkan Tahun Penilaian (T) yang aktif:
 * - Memprioritaskan akta di Tahun T yang memiliki mutasi/peralihan saham (`hasShareMutationFromPrev`)
 *   sebagai Akta 2 (Saat Perubahan), dan akta tepat sebelumnya secara kronologis sebagai Akta 1.
 * - Jika Tahun T tidak tersedia di file JSON, merekomendasikan akta dengan tahun terdekat terhadap T.
 */
export function recommendAhuDeedsForValuationYear(
  deeds: ParsedAhuDeedOption[],
  valuationYear: number
): AhuYearRecommendation {
  if (deeds.length === 0) {
    return {
      valuationYear,
      recommendedAkta1Id: null,
      recommendedAkta2Id: null,
      matchType: 'fallback',
      nearestYearDiff: null,
      recommendedYear: null,
      reason: 'Belum ada entri akta yang tersedia pada file JSON AHU.',
    };
  }

  // 1) Cari kecocokan persis dengan Tahun Penilaian (T)
  const exactIndices: number[] = [];
  deeds.forEach((d, idx) => {
    if (d.year === valuationYear) exactIndices.push(idx);
  });

  if (exactIndices.length > 0) {
    // Jika ada beberapa akta di Tahun T, prioritaskan yang memiliki mutasi saham
    const mutatingInExact = exactIndices.filter((idx) => deeds[idx].hasShareMutationFromPrev);
    const akta2Idx =
      mutatingInExact.length > 0
        ? mutatingInExact[mutatingInExact.length - 1]
        : exactIndices[exactIndices.length - 1];
    const akta1Idx = akta2Idx > 0 ? akta2Idx - 1 : null;
    const akta2 = deeds[akta2Idx];
    const akta1 = akta1Idx !== null ? deeds[akta1Idx] : null;

    const akta2Desc = `${akta2.nomorAkta ? `Akta No. ${akta2.nomorAkta}` : 'Akta'} (${akta2.tanggalAkta || `Tahun ${akta2.year}`})`;
    const akta1Desc = akta1
      ? ` dan ${akta1.nomorAkta ? `Akta No. ${akta1.nomorAkta}` : 'akta sebelumnya'} (${akta1.tanggalAkta || (akta1.year ? `Tahun ${akta1.year}` : 'sebelumnya')}) sebagai Akta 1 (Sebelum Perubahan)`
      : ' (hanya tersedia 1 akta pada/sebelum tahun tersebut)';
    const mutationNote =
      mutatingInExact.length > 0
        ? ' dengan indikasi mutasi kepemilikan saham'
        : '';

    return {
      valuationYear,
      recommendedAkta1Id: akta1 ? akta1.id : null,
      recommendedAkta2Id: akta2.id,
      matchType: 'exact',
      nearestYearDiff: 0,
      recommendedYear: valuationYear,
      reason: `Ditemukan akta Tahun ${valuationYear}${mutationNote} yang sesuai persis dengan Tahun Penilaian (T = ${valuationYear}). Direkomendasikan ${akta2Desc} sebagai Akta 2 (Saat Perubahan)${akta1Desc}.`,
    };
  }

  // 2) Jika Tahun T tidak ada, cari tahun terdekat (prioritas tahun <= T dan yang bermutasi saham jika selisih sama)
  const withYear = deeds
    .map((d, idx) => ({ d, idx }))
    .filter((item) => item.d.year !== null);

  if (withYear.length > 0) {
    let best = withYear[0];
    let bestDiff = Math.abs((best.d.year as number) - valuationYear);

    for (const candidate of withYear.slice(1)) {
      const cYear = candidate.d.year as number;
      const bYear = best.d.year as number;
      const diff = Math.abs(cYear - valuationYear);
      const sameYearBetterMutation =
        cYear === bYear &&
        Boolean(candidate.d.hasShareMutationFromPrev) &&
        !best.d.hasShareMutationFromPrev;
      const sameYearBothOrNeitherMutationLater =
        cYear === bYear &&
        Boolean(candidate.d.hasShareMutationFromPrev) === Boolean(best.d.hasShareMutationFromPrev) &&
        candidate.idx > best.idx;
      const isBetter =
        diff < bestDiff ||
        (diff === bestDiff &&
          (sameYearBetterMutation ||
            sameYearBothOrNeitherMutationLater ||
            (cYear <= valuationYear && bYear > valuationYear) ||
            (cYear < valuationYear && bYear < valuationYear && candidate.idx > best.idx) ||
            (cYear > valuationYear && bYear > valuationYear && candidate.idx < best.idx)));
      if (isBetter) {
        best = candidate;
        bestDiff = diff;
      }
    }

    const akta2Idx = best.idx;
    const akta1Idx = akta2Idx > 0 ? akta2Idx - 1 : null;
    const akta2 = deeds[akta2Idx];
    const akta1 = akta1Idx !== null ? deeds[akta1Idx] : null;
    const recYear = akta2.year as number;
    const akta2Desc = `${akta2.nomorAkta ? `Akta No. ${akta2.nomorAkta}` : 'Akta'} (Tahun ${recYear})`;
    const akta1Desc = akta1
      ? ` dengan ${akta1.nomorAkta ? `Akta No. ${akta1.nomorAkta}` : 'akta sebelumnya'} (${akta1.year ? `Tahun ${akta1.year}` : 'sebelumnya'}) sebagai Akta 1 (Sebelum Perubahan)`
      : '';

    return {
      valuationYear,
      recommendedAkta1Id: akta1 ? akta1.id : null,
      recommendedAkta2Id: akta2.id,
      matchType: 'nearest',
      nearestYearDiff: bestDiff,
      recommendedYear: recYear,
      reason: `Tahun Penilaian (T = ${valuationYear}) tidak ditemukan secara persis pada file JSON ini. Tahun terdekat adalah Tahun ${recYear} (selisih ${bestDiff} tahun), direkomendasikan ${akta2Desc} sebagai Akta 2 (Saat Perubahan)${akta1Desc}.`,
    };
  }

  // 3) Fallback bila tidak ada tahun sama sekali pada JSON
  const akta2Idx = deeds.length - 1;
  const akta1Idx = deeds.length >= 2 ? deeds.length - 2 : null;
  return {
    valuationYear,
    recommendedAkta1Id: akta1Idx !== null ? deeds[akta1Idx].id : null,
    recommendedAkta2Id: deeds[akta2Idx].id,
    matchType: 'fallback',
    nearestYearDiff: null,
    recommendedYear: null,
    reason: `Informasi tahun akta tidak tercatat pada file JSON ini. Sistem memilih entri terakhir sebagai Akta 2${akta1Idx !== null ? ' dan entri sebelumnya sebagai Akta 1' : ''}; Anda dapat menyesuaikan pilihan secara manual.`,
  };
}

/**
 * Mengevaluasi indikasi Hubungan Istimewa Pasal 18 ayat (4) UU PPh untuk pasangan Akta 1 dan Akta 2 terpilih.
 */
export function evaluateSelectedDeedsSpecialRelationship(params: {
  parsedAhuJson: ParsedAhuJsonResult;
  akta1Deed: ParsedAhuDeedOption | null;
  akta2Deed: ParsedAhuDeedOption | null;
}): SelectedPairSpecialRelationSummary | null {
  const { parsedAhuJson, akta1Deed, akta2Deed } = params;
  if (!parsedAhuJson.ahuProfile || !parsedAhuJson.specialRelationshipReport) {
    return null;
  }
  return analyzeSelectedPairSpecialRelationship({
    profile: parsedAhuJson.ahuProfile,
    specialReport: parsedAhuJson.specialRelationshipReport,
    akta1Tx: akta1Deed?.ahuTransaction ?? null,
    akta2Tx: akta2Deed?.ahuTransaction ?? null,
  });
}

function resolveIntegritySafePercentages(
  values: number[],
  total: number
): Array<number | ''> {
  if (total <= 0) return values.map(() => '');
  const ceilingPcts = values.map((v) =>
    v > 0 ? calculatePreciseCeilingPercentage(v, total) : ''
  );
  const ceilingSumHundredths = ceilingPcts.reduce<number>(
    (acc, p) => acc + (typeof p === 'number' ? Math.round(p * 100) : 0),
    0
  );
  const ceilingSum = ceilingSumHundredths / 100;
  if (ceilingSum >= MIN_VALID_PERCENT_TOTAL && ceilingSum <= MAX_VALID_PERCENT_TOTAL) {
    return ceilingPcts;
  }
  // Fallback ke pembulatan standar 2 desimal jika banyak pemegang saham kecil membuat ceiling > 100.02%
  return values.map((v) =>
    v > 0 ? Math.round(((v * 100) / total) * 100) / 100 : ''
  );
}

/**
 * Menggabungkan dua akta terpilih dari file JSON AHU menjadi state `AhuTransactionData`
 * siap tampil di Formulir & Pratinjau Data AHU (terisolasi penuh dari kalkulasi Tahap 1–5).
 */
export function buildAhuTransactionDataFromDeedSelection(params: {
  akta1Deed: ParsedAhuDeedOption | null;
  akta2Deed: ParsedAhuDeedOption | null;
  existingAhuData?: AhuTransactionData;
  ahuProfile?: AhuCompanyProfile;
  sourceFilename?: string;
  autoHighlightChangedRows?: boolean;
  applySuggestedRelatedParty?: {
    bases: AhuRelatedPartyBasis[];
    notes: string;
  } | null;
}): AhuTransactionData {
  const {
    akta1Deed,
    akta2Deed,
    existingAhuData,
    ahuProfile,
    sourceFilename,
    autoHighlightChangedRows = true,
    applySuggestedRelatedParty,
  } = params;

  const nomorAkta1 = akta1Deed?.nomorAkta ?? '';
  const tanggalAkta1 = akta1Deed ? formatAktaDateIndonesian(akta1Deed.tanggalAkta) || akta1Deed.tanggalAkta : '';
  const nomorAkta2 = akta2Deed?.nomorAkta ?? '';
  const tanggalAkta2 = akta2Deed ? formatAktaDateIndonesian(akta2Deed.tanggalAkta) || akta2Deed.tanggalAkta : '';

  const orderKeys: string[] = [];
  const rowMap = new Map<string, AhuShareholderEntity>();
  const keyByCanonical = new Map<string, string>();
  const keyByName = new Map<string, string>();
  const keyByNik = new Map<string, string>();
  const keyByNpwp = new Map<string, string>();

  const normalizeNikDigits = (nik?: string): string => {
    const digits = (nik || '').replace(/\D/g, '');
    return digits.length >= 12 && !/^0+$/.test(digits) ? digits : '';
  };

  const areNamesCompatibleForNpwpFallback = (nameA: string, nameB: string): boolean => {
    if (!nameA || !nameB) return true;
    if (nameA === nameB) return true;
    return nameA.includes(nameB) || nameB.includes(nameA);
  };

  const findOrCreateRow = (
    entry: ParsedAhuShareholderEntry,
    usedKeysInCurrentDeed: Set<string>
  ): { rowKey: string; row: AhuShareholderEntity } => {
    const canonicalKey = entry.canonicalKey ? entry.canonicalKey.trim().toUpperCase() : '';
    const nameKey = normalizePersonKey(entry.nama);
    const nikKey = normalizeNikDigits(entry.nik);
    const npwpKey = normalizeNpwpDigits(entry.npwp);

    // 1) Cocokkan berdasarkan identitas individu terlebih dahulu (canonicalKey / nama / NIK)
    //    agar pasangan suami-istri yang memakai NPWP keluarga sama (Pasal 8 UU PPh) TIDAK tertimpa/tergabung.
    let existingKey: string | undefined =
      (canonicalKey ? keyByCanonical.get(canonicalKey) : undefined) ??
      (nameKey ? keyByName.get(nameKey) : undefined) ??
      (nikKey ? keyByNik.get(nikKey) : undefined);

    // 2) Fallback ke NPWP HANYA bila nama kompatibel (atau kosong) dan baris tersebut belum terpakai di akta yang sama
    if (!existingKey && npwpKey) {
      const candidateKey = keyByNpwp.get(npwpKey);
      if (candidateKey && !usedKeysInCurrentDeed.has(candidateKey)) {
        const candidateRow = rowMap.get(candidateKey);
        const candidateNameKey = candidateRow
          ? normalizePersonKey(candidateRow.nama_pemegang_saham)
          : '';
        if (areNamesCompatibleForNpwpFallback(nameKey, candidateNameKey)) {
          existingKey = candidateKey;
        }
      }
    }

    if (existingKey && rowMap.has(existingKey)) {
      const existing = rowMap.get(existingKey)!;
      if (!existing.alamat && entry.alamat) existing.alamat = entry.alamat;
      if (!existing.npwp && entry.npwp) existing.npwp = entry.npwp;
      if (canonicalKey && !keyByCanonical.has(canonicalKey)) keyByCanonical.set(canonicalKey, existingKey);
      if (nameKey && !keyByName.has(nameKey)) keyByName.set(nameKey, existingKey);
      if (nikKey && !keyByNik.has(nikKey)) keyByNik.set(nikKey, existingKey);
      if (npwpKey && !keyByNpwp.has(npwpKey)) keyByNpwp.set(npwpKey, existingKey);
      return { rowKey: existingKey, row: existing };
    }

    const rowKey = `sh-${orderKeys.length + 1}`;
    const newRow: AhuShareholderEntity = {
      id: `ahu-json-${Date.now()}-${orderKeys.length + 1}-${Math.random().toString(36).slice(2, 6)}`,
      nama_pemegang_saham: entry.nama,
      alamat: entry.alamat,
      npwp: entry.npwp,
      nomor_akta_1: nomorAkta1,
      tanggal_akta_1: tanggalAkta1,
      jabatan_1: '',
      jumlah_saham_1: '',
      nilai_modal_1: '',
      persentase_1: '',
      nomor_akta_2: nomorAkta2,
      tanggal_akta_2: tanggalAkta2,
      jabatan_2: '',
      jumlah_saham_2: '',
      nilai_modal_2: '',
      persentase_2: '',
      isHighlighted: false,
      highlightRole: null,
    };

    orderKeys.push(rowKey);
    rowMap.set(rowKey, newRow);
    if (canonicalKey) keyByCanonical.set(canonicalKey, rowKey);
    if (nameKey) keyByName.set(nameKey, rowKey);
    if (nikKey) keyByNik.set(nikKey, rowKey);
    if (npwpKey && !keyByNpwp.has(npwpKey)) keyByNpwp.set(npwpKey, rowKey);
    return { rowKey, row: newRow };
  };

  const sumNumOrEmpty = (a: number | '', b: number | ''): number | '' => {
    const total = (Number(a) || 0) + (Number(b) || 0);
    return total > 0 ? total : '';
  };

  if (akta1Deed) {
    const usedInAkta1 = new Set<string>();
    for (const sh of akta1Deed.shareholders) {
      const { rowKey, row } = findOrCreateRow(sh, usedInAkta1);
      row.jabatan_1 = mergeJabatanStrings(row.jabatan_1 ?? '', sh.jabatan);
      if (usedInAkta1.has(rowKey)) {
        row.jumlah_saham_1 = sumNumOrEmpty(row.jumlah_saham_1, sh.jumlahSaham);
        row.nilai_modal_1 = sumNumOrEmpty(row.nilai_modal_1, sh.nilaiModal);
      } else {
        row.jumlah_saham_1 = sh.jumlahSaham;
        row.nilai_modal_1 = sh.nilaiModal;
        row.persentase_1 = sh.persentase;
      }
      usedInAkta1.add(rowKey);
    }
  }

  if (akta2Deed) {
    const usedInAkta2 = new Set<string>();
    for (const sh of akta2Deed.shareholders) {
      const { rowKey, row } = findOrCreateRow(sh, usedInAkta2);
      row.jabatan_2 = mergeJabatanStrings(row.jabatan_2 ?? '', sh.jabatan);
      if (usedInAkta2.has(rowKey)) {
        row.jumlah_saham_2 = sumNumOrEmpty(row.jumlah_saham_2, sh.jumlahSaham);
        row.nilai_modal_2 = sumNumOrEmpty(row.nilai_modal_2, sh.nilaiModal);
      } else {
        row.jumlah_saham_2 = sh.jumlahSaham;
        row.nilai_modal_2 = sh.nilaiModal;
        row.persentase_2 = sh.persentase;
      }
      usedInAkta2.add(rowKey);
    }
  }

  // Lengkapi jabatan pengurus untuk pemegang saham yang tetap menjabat meski melepas seluruh sahamnya pada salah satu akta
  if (akta1Deed?.ahuTransaction) {
    for (const rec of akta1Deed.ahuTransaction.records) {
      const key =
        keyByCanonical.get(rec.canonicalKey.toUpperCase()) ??
        keyByName.get(normalizePersonKey(rec.nama));
      if (key && rowMap.has(key)) {
        const row = rowMap.get(key)!;
        const cleanJab = cleanAhuDashString(rec.jabatan);
        if (cleanJab && !row.jabatan_1) {
          row.jabatan_1 = cleanJab;
        }
      }
    }
  }
  if (akta2Deed?.ahuTransaction) {
    for (const rec of akta2Deed.ahuTransaction.records) {
      const key =
        keyByCanonical.get(rec.canonicalKey.toUpperCase()) ??
        keyByName.get(normalizePersonKey(rec.nama));
      if (key && rowMap.has(key)) {
        const row = rowMap.get(key)!;
        const cleanJab = cleanAhuDashString(rec.jabatan);
        if (cleanJab && !row.jabatan_2) {
          row.jabatan_2 = cleanJab;
        }
      }
    }
  }

  const mergedRows = orderKeys.map((k) => rowMap.get(k)!);

  const totalSaham1 = mergedRows.reduce((acc, r) => acc + (Number(r.jumlah_saham_1) || 0), 0);
  const totalModal1 = mergedRows.reduce((acc, r) => acc + (Number(r.nilai_modal_1) || 0), 0);
  const totalSaham2 = mergedRows.reduce((acc, r) => acc + (Number(r.jumlah_saham_2) || 0), 0);
  const totalModal2 = mergedRows.reduce((acc, r) => acc + (Number(r.nilai_modal_2) || 0), 0);

  const basis1 = totalSaham1 > 0
    ? mergedRows.map((r) => Number(r.jumlah_saham_1) || 0)
    : mergedRows.map((r) => Number(r.nilai_modal_1) || 0);
  const pcts1 = resolveIntegritySafePercentages(basis1, totalSaham1 > 0 ? totalSaham1 : totalModal1);

  const basis2 = totalSaham2 > 0
    ? mergedRows.map((r) => Number(r.jumlah_saham_2) || 0)
    : mergedRows.map((r) => Number(r.nilai_modal_2) || 0);
  const pcts2 = resolveIntegritySafePercentages(basis2, totalSaham2 > 0 ? totalSaham2 : totalModal2);

  const hasBothDeedData = Boolean(akta1Deed && akta2Deed);

  const finalizedRows = mergedRows.map((r, idx) => {
    const inferredRole = hasBothDeedData ? inferAhuRowHighlightRoleFromDelta(r) : null;
    const nextRole = autoHighlightChangedRows ? inferredRole : (r.highlightRole ?? null);

    return {
      ...r,
      persentase_1: pcts1[idx] !== '' ? pcts1[idx] : r.persentase_1,
      persentase_2: pcts2[idx] !== '' ? pcts2[idx] : r.persentase_2,
      isHighlighted: autoHighlightChangedRows ? nextRole !== null : Boolean(r.isHighlighted),
      highlightRole: nextRole,
    };
  });

  // Ringkas metadata legal AHU (tanpa menyimpan rawJson mentah ke localStorage)
  let ahuMetadata: AhuLegalMetadata | undefined = existingAhuData?.ahuMetadata;
  if (ahuProfile || akta1Deed?.nomorSk || akta2Deed?.nomorSk || akta1Deed?.namaNotaris || akta2Deed?.namaNotaris) {
    const boList: AhuBeneficialOwnerSummary[] = ahuProfile
      ? ahuProfile.beneficialOwners
          .filter((bo) => cleanAhuDashString(bo.namaLengkap).length > 0)
          .map((bo) => ({
            namaLengkap: cleanAhuDashString(bo.namaLengkap),
            hubunganBo: cleanAhuDashString(bo.hubunganBo),
            nomorIdentitas: cleanAhuDashString(bo.nomorIdentitas) || undefined,
            npwp: cleanAhuDashString(bo.npwp) || undefined,
            alamat: cleanAhuDashString(bo.alamat) || undefined,
          }))
      : existingAhuData?.ahuMetadata?.beneficialOwners ?? [];

    const activeTx = akta2Deed?.ahuTransaction ?? akta1Deed?.ahuTransaction;
    const effectiveHargaPerLembar =
      akta2Deed?.hargaPerLembar ||
      akta1Deed?.hargaPerLembar ||
      ahuProfile?.hargaPerLembar ||
      (totalSaham2 > 0 && totalModal2 > 0 ? Math.round(totalModal2 / totalSaham2) : 0) ||
      (totalSaham1 > 0 && totalModal1 > 0 ? Math.round(totalModal1 / totalSaham1) : 0);

    ahuMetadata = {
      sourceFilename: sourceFilename || existingAhuData?.ahuMetadata?.sourceFilename,
      idPerseroan: ahuProfile ? cleanAhuDashString(ahuProfile.idPerseroan) || undefined : existingAhuData?.ahuMetadata?.idPerseroan,
      namaPerseroan: ahuProfile ? cleanAhuDashString(ahuProfile.nama) || undefined : existingAhuData?.ahuMetadata?.namaPerseroan,
      bentukBadan: ahuProfile ? cleanAhuDashString(ahuProfile.bentukBadan) || undefined : existingAhuData?.ahuMetadata?.bentukBadan,
      npwpBadan: ahuProfile ? cleanAhuDashString(ahuProfile.npwpBadan) || undefined : existingAhuData?.ahuMetadata?.npwpBadan,
      jenisModal: ahuProfile ? cleanAhuDashString(ahuProfile.jenisModal) || undefined : existingAhuData?.ahuMetadata?.jenisModal,
      alamatPerseroan: ahuProfile ? composeAhuCompanyAddress(ahuProfile) || undefined : existingAhuData?.ahuMetadata?.alamatPerseroan,
      nomorSk1: cleanAhuDashString(akta1Deed?.nomorSk) || undefined,
      tanggalSk1: cleanAhuDashString(akta1Deed?.tanggalSk) || undefined,
      namaNotaris1: cleanAhuDashString(akta1Deed?.namaNotaris) || undefined,
      nomorSk2: cleanAhuDashString(akta2Deed?.nomorSk) || undefined,
      tanggalSk2: cleanAhuDashString(akta2Deed?.tanggalSk) || undefined,
      namaNotaris2: cleanAhuDashString(akta2Deed?.namaNotaris) || undefined,
      modalDasarTotal: activeTx?.modalDasarTotal || ahuProfile?.modalDasarTotal || undefined,
      modalDasarLembar: activeTx?.modalDasarLembar || ahuProfile?.modalDasarLembar || undefined,
      hargaPerLembar: effectiveHargaPerLembar > 0 ? effectiveHargaPerLembar : undefined,
      modalDitempatkanLembar: totalSaham2 || totalSaham1 || ahuProfile?.modalDitempatkanLembar || undefined,
      modalDisetorTotal: totalModal2 || totalModal1 || ahuProfile?.modalDisetorTotal || undefined,
      beneficialOwners: boList.length > 0 ? boList : undefined,
    };
  }

  const nextRelatedPartyBases =
    applySuggestedRelatedParty && applySuggestedRelatedParty.bases.length > 0
      ? applySuggestedRelatedParty.bases
      : existingAhuData?.relatedPartyBases ?? [];

  const nextRelatedPartyNotes =
    applySuggestedRelatedParty && applySuggestedRelatedParty.notes.trim()
      ? applySuggestedRelatedParty.notes.trim()
      : existingAhuData?.relatedPartyNotes ?? '';

  return {
    nomorAkta1,
    tanggalAkta1,
    nomorAkta2,
    tanggalAkta2,
    shareholders: finalizedRows,
    relatedPartyBases: nextRelatedPartyBases,
    relatedPartyNotes: nextRelatedPartyNotes,
    ahuMetadata,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Menyusun payload sinkronisasi opt-in dari Data AHU ke Tab Identitas Wajib Pajak & Objek.
 * Hanya diterapkan saat penilai menekan tombol sinkronisasi secara eksplisit.
 */
export function buildAhuIdentitySyncPayload(params: {
  ahuData: AhuTransactionData;
  parsedAhuJson?: ParsedAhuJsonResult | null;
  selectedTransferorId?: string;
}): AhuIdentitySyncPayload {
  const { ahuData, parsedAhuJson, selectedTransferorId } = params;
  const meta = ahuData.ahuMetadata;
  const profile = parsedAhuJson?.ahuProfile;

  const rawCompanyName =
    cleanAhuDashString(meta?.namaPerseroan) ||
    cleanAhuDashString(profile?.nama) ||
    cleanAhuDashString(parsedAhuJson?.companyName);
  const bentukBadan =
    cleanAhuDashString(meta?.bentukBadan) || cleanAhuDashString(profile?.bentukBadan);
  const formattedCompanyName =
    rawCompanyName &&
    !/^(pt|cv|ud|yayasan|koperasi)\b/i.test(rawCompanyName) &&
    /perseroan terbatas/i.test(bentukBadan)
      ? `PT ${rawCompanyName}`
      : rawCompanyName;

  const npwp = cleanAhuDashString(meta?.npwpBadan) || cleanAhuDashString(profile?.npwpBadan);
  const address =
    cleanAhuDashString(meta?.alamatPerseroan) ||
    (profile ? composeAhuCompanyAddress(profile) : '');

  const jenisModal =
    cleanAhuDashString(meta?.jenisModal) || cleanAhuDashString(profile?.jenisModal);
  let legalEntityType: CompanyMetadata['legalEntityType'] | undefined;
  if (/\bpma\b/i.test(jenisModal)) {
    legalEntityType = 'PMA';
  } else if (/\btbk\b/i.test(formattedCompanyName)) {
    legalEntityType = 'PT Tbk';
  } else if (/^(cv|firma)\b/i.test(bentukBadan) || /^(cv|firma)\b/i.test(formattedCompanyName)) {
    legalEntityType = 'CV / Firma';
  } else if (/perseroan terbatas/i.test(bentukBadan) || /^pt\b/i.test(formattedCompanyName)) {
    legalEntityType = 'PT Tertutup';
  }

  const totals = computeSingleSourceTotals(ahuData.shareholders || []);
  const totalSharesOutstanding =
    totals.totalSaham2 || totals.totalSaham1 || meta?.modalDitempatkanLembar || 0;
  const totalModal =
    totals.totalModal2 || totals.totalModal1 || meta?.modalDisetorTotal || 0;
  const parValuePerShare =
    meta?.hargaPerLembar ||
    (totalSharesOutstanding > 0 && totalModal > 0
      ? Math.round(totalModal / totalSharesOutstanding)
      : 0);

  const transactionDateDdMmYyyy =
    formatAhuDateToDdMmYyyy(ahuData.tanggalAkta2) ||
    formatAhuDateToDdMmYyyy(ahuData.tanggalAkta1) ||
    formatAhuDateToDdMmYyyy(meta?.tanggalSk2 || '');

  // Kumpulkan fallback NIK dari profil AHU (jika tersedia di memori dan NPWP kosong)
  const nikByName = new Map<string, string>();
  if (profile) {
    const collectNik = (recs: Array<{ nama: string; nik: string }>) => {
      for (const r of recs) {
        const cleanNik = cleanAhuDashString(r.nik);
        if (!cleanNik) continue;
        const nKey = normalizePersonKey(r.nama);
        if (nKey && !nikByName.has(nKey)) {
          nikByName.set(nKey, cleanNik);
        }
      }
    };
    collectNik(profile.currentRecords);
    for (const tx of profile.transactions) {
      collectNik(tx.records);
    }
  }

  // Kandidat pihak pengalih (pemegang saham yang berkurang lembar sahamnya pada Akta 1 -> Akta 2)
  const transferorCandidates: AhuTransferorCandidate[] = (ahuData.shareholders || [])
    .map((row) => {
      const s1 = Number(row.jumlah_saham_1) || 0;
      const s2 = Number(row.jumlah_saham_2) || 0;
      const delta = s1 - s2;
      const nama = (row.nama_pemegang_saham || '').trim();
      const isCorporate = /^(pt|cv|ud|yayasan|koperasi|firma)\b/i.test(nama);
      const rawNpwp = (row.npwp || '').trim();
      const resolvedNpwpOrNik = rawNpwp || nikByName.get(normalizePersonKey(nama)) || '';
      return {
        id: row.id,
        nama,
        npwp: resolvedNpwpOrNik,
        alamat: (row.alamat || '').trim(),
        deltaShares: Math.abs(delta),
        sharesBefore: s1,
        sharesAfter: s2,
        isCorporate,
        _rawDelta: delta,
      };
    })
    .filter((c) => c.nama && c._rawDelta > 0)
    .sort((a, b) => b.deltaShares - a.deltaShares)
    .map(({ _rawDelta: _, ...cand }) => cand);

  const chosenTransferor =
    (selectedTransferorId
      ? transferorCandidates.find((c) => c.id === selectedTransferorId)
      : null) ??
    transferorCandidates[0] ??
    null;

  return {
    companyName: formattedCompanyName || undefined,
    npwp: npwp || undefined,
    address: address || undefined,
    legalEntityType,
    transactionDateDdMmYyyy: transactionDateDdMmYyyy || undefined,
    totalSharesOutstanding: totalSharesOutstanding > 0 ? totalSharesOutstanding : undefined,
    parValuePerShare: parValuePerShare > 0 ? parValuePerShare : undefined,
    sharesOwnedOrTransferred:
      chosenTransferor && chosenTransferor.deltaShares > 0
        ? chosenTransferor.deltaShares
        : undefined,
    transferor: chosenTransferor,
    transferorCandidates,
  };
}
