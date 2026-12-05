import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeightRule,
  ImageRun,
  LeaderType,
  Packer,
  PageBorderDisplay,
  PageBorderOffsetFrom,
  PageNumber,
  Paragraph,
  SectionType,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TabStopPosition,
  TabStopType,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import { SessionMetadata } from '../types/auth';
import { ComputedPipelineSnapshot } from '../agent/toolRegistry';
import {
  ComputedYearMetrics,
  KkpnAdminConfig,
  ReportSection,
  TaxCapitalGainResult,
  ValuationProject,
  ValuationResult,
} from '../types/valuation';
import { formatDateTimeId, formatIdr, formatNumber, formatPct } from '../utils/formatters';
import {
  getPmk79JenisNilaiByCode,
  getPmk79PenggunaanHasilByCode,
} from '../data/pmk79Pasal5Data';
import { evaluateSe2ChecklistSummary } from '../data/se2Pj2026BusinessMatrix';
import { getDefaultKkpnAdminConfig } from '../storage/localWorkspaceStore';
import {
  KEMENKEU_COLOR_LOGO_DATA_URI,
  getKemenkeuColorLogoBytes,
} from '../assets/kemenkeuColorLogo';
import { MacroBenchmarkComparison } from './macroKluRegistry';
import { Stage2CostOfCapitalResult } from './costOfCapitalEngine';
import { ProFormaOutput } from './proFormaEngine';
import { formatIdPct } from './kkpnDataBuilder';
import { buildTteSignatureBlockDocx } from './kkpnExporters';
import { buildLpnFrontMatterModel } from './lpnFrontMatterBuilder';
import { formatAktaDateIndonesian, LpnAhuTableModel } from './ahuUtils';

export interface LpnCoverModel {
  judulLaporan: string;
  nomorLaporanLine: string;
  tanggalLaporan: string;
  namaWajibPajak: string;
  npwpWajibPajak: string;
  objekPenilaian: string;
  tanggalPenilaian: string;
  untukTahunPajak: string;
  kanwilDjpUpper: string;
  unitKerjaUpper: string;
  tahunLaporan: string;
  logoDataUri: string;
}

export function resolveReportSignerAdmin(project: ValuationProject): KkpnAdminConfig {
  const valYear = project.metadata.valuationYear || project.stage2.valuationYear;
  return {
    ...getDefaultKkpnAdminConfig(project.stage6.appraiserTeam || project.createdByName, valYear),
    ...(project.stage6.kkpnAdmin ?? {}),
  };
}

export function formatLpnCoverNomor(rawNumber: string | undefined | null): string {
  const trimmed = String(rawNumber ?? '').trim();
  if (!trimmed) return 'Nomor LAP - .... /..../..../20..';
  if (/^nomor\s+/i.test(trimmed)) {
    return trimmed
      .replace(/^nomor\s+/i, 'Nomor ')
      .replace(/^Nomor\s+LAP\s*-\s*/i, 'Nomor LAP - ');
  }
  if (/^lap[\s\-–—]+/i.test(trimmed)) {
    const rest = trimmed.replace(/^lap[\s\-–—]+/i, '').trim();
    return rest ? `Nomor LAP - ${rest}` : 'Nomor LAP - .... /..../..../20..';
  }
  return `Nomor LAP - ${trimmed}`;
}

function extractReportYearFromDate(tanggalLaporan: string, fallbackYear: number): string {
  const match = String(tanggalLaporan ?? '').match(/\b(19\d{2}|20\d{2})\b/);
  if (match) return match[1];
  return String(fallbackYear || new Date().getFullYear());
}

/**
 * Membangun model data Halaman Sampul Laporan Penilaian Bisnis Kriteria II
 * sesuai petunjuk pengisian Nomor (1) s.d. (10) Lampiran SE-2/PJ/2026.
 */
export function buildLpnCoverModel(project: ValuationProject): LpnCoverModel {
  const admin = resolveReportSignerAdmin(project);
  const valYear = project.metadata.valuationYear || project.stage2.valuationYear;

  const totalShares =
    project.stage4.inputs.totalIssuedShares || project.metadata.totalSharesOutstanding || 0;
  const sharesTransferred =
    project.stage5.inputs.sharesTransferred || project.metadata.sharesOwnedOrTransferred || 0;
  const ownershipPct = totalShares > 0 ? (sharesTransferred / totalShares) * 100 : 0;
  const entityName = project.metadata.companyName?.trim() || '-';
  const objekPenilaian =
    ownershipPct > 0
      ? `${formatIdPct(ownershipPct, 2)} Saham ${entityName}`
      : `Saham ${entityName}`;

  const tanggalLaporan = admin.tanggalKkpn?.trim() || '-';
  const tahunLaporan = extractReportYearFromDate(
    tanggalLaporan,
    Math.max(valYear || 2026, new Date().getFullYear())
  );
  const kanwilDjpUpper = (
    admin.kanwilDjp?.trim() || 'KANTOR WILAYAH DIREKTORAT JENDERAL PAJAK'
  ).toUpperCase();
  const unitKerjaUpper = (
    admin.namaUnitKerja?.trim() || 'KANTOR PELAYANAN PAJAK PRATAMA'
  ).toUpperCase();

  return {
    judulLaporan: 'LAPORAN PENILAIAN BISNIS',
    nomorLaporanLine: formatLpnCoverNomor(project.stage6.reportNumber),
    tanggalLaporan: formatAktaDateIndonesian(tanggalLaporan) || tanggalLaporan,
    namaWajibPajak: project.metadata.taxpayerName?.trim() || '-',
    npwpWajibPajak: project.metadata.taxpayerNpwp?.trim() || '-',
    objekPenilaian,
    tanggalPenilaian:
      formatAktaDateIndonesian(project.stage6.valuationDate?.trim() || '') ||
      project.stage6.valuationDate?.trim() ||
      '-',
    untukTahunPajak: valYear ? String(valYear) : '-',
    kanwilDjpUpper,
    unitKerjaUpper,
    tahunLaporan,
    logoDataUri: KEMENKEU_COLOR_LOGO_DATA_URI,
  };
}

/**
 * Deterministic Integrated Report Builder (Tahap 6).
 * Assembles verified numeric tables and baseline Indonesian valuation narrative
 * which can be enriched by the LLM Agent and exported to Markdown, Print HTML, or JSON.
 */
export function buildDeterministicReportDraft(params: {
  project: ValuationProject;
  historicalMetrics: ComputedYearMetrics[];
  macroBenchmark: MacroBenchmarkComparison;
  costOfCapital?: Stage2CostOfCapitalResult;
  proForma: ProFormaOutput;
  valuation: ValuationResult;
  taxResult: TaxCapitalGainResult;
}): {
  executiveSummary: string;
  sections: ReportSection[];
  complianceNotes: string[];
} {
  const { project, historicalMetrics, macroBenchmark, costOfCapital, proForma, valuation, taxResult } = params;
  const meta = project.metadata;
  const latestHist = historicalMetrics[historicalMetrics.length - 1];
  const firstHist = historicalMetrics[0];
  const jenisNilai = getPmk79JenisNilaiByCode(meta.pmk79JenisNilaiCode);
  const penggunaanHasil = getPmk79PenggunaanHasilByCode(meta.pmk79PenggunaanHasilCode);
  const se2Summary = evaluateSe2ChecklistSummary(project.stage2.se2Classification);

  const dlocPctLabel = valuation.dlocPctApplied !== undefined ? valuation.dlocPctApplied : 0;
  const dlomPctLabel =
    valuation.dlomPctApplied !== undefined ? valuation.dlomPctApplied : project.stage4.inputs.dlomPct;
  const approachDesc =
    valuation.activeApproachMode === 'ntav'
      ? 'Pendekatan Aset (Net Tangible Asset Value / NTAV)'
      : valuation.activeApproachMode === 'reconciled'
        ? `rekonsiliasi Pendekatan Pendapatan (DCF ${valuation.activeDcfMethod ?? 'FCFF'} ${project.stage4.inputs.weightDcfPct}%), Pendekatan Pasar (Multiples ${project.stage4.inputs.weightMultiplesPct}%), dan Pendekatan Aset (NTAV ${project.stage4.inputs.weightNavPct}%)`
        : `Pendekatan Pendapatan (Discounted Cash Flow / DCF metode ${valuation.activeDcfMethod ?? 'FCFF'})`;

  const executiveSummary = `Berdasarkan penilaian atas 100% ekuitas ${meta.companyName} (NPWP: ${meta.npwp}) per tanggal penilaian ${project.stage6.valuationDate} sesuai PMK Nomor 79 Tahun 2023 Pasal 5 ayat (1) huruf ${jenisNilai.code} (${jenisNilai.shortTitle}) untuk penggunaan hasil penilaian Pasal 5 ayat (2) huruf ${penggunaanHasil.code} (${penggunaanHasil.shortTitle}), dengan menggunakan ${approachDesc}, indikasi Nilai Ekuitas 100% sebelum diskon tercatat sebesar ${formatIdr(valuation.indicatedEquityBeforeAdj)}. Setelah penyesuaian bertingkat (Waterfall Method) DLOC sebesar ${formatPct(dlocPctLabel)} dan DLOM sebesar ${formatPct(dlomPctLabel)} (diskon efektif kumulatif ${formatPct(valuation.totalEffectiveDiscountPct ?? dlomPctLabel)}), Nilai Pasar Wajar 100% ekuitas ditetapkan sebesar ${formatIdr(valuation.finalFairMarketValueEquity)} atau ${formatIdr(valuation.fairValuePerShare)} per lembar saham. Untuk pengalihan sebanyak ${formatNumber(project.stage5.inputs.sharesTransferred)} lembar saham (${formatPct(taxResult.ownershipTransferredPct)}), Nilai Pasar Wajar porsi saham dialihkan sebesar ${formatIdr(valuation.fairValueTransferredPortion)} dengan potensi selisih terhadap nilai transaksi dilaporkan sebesar ${formatIdr(taxResult.valuationGapAmount)} dan estimasi potensi koreksi PPh sebesar ${formatIdr(taxResult.potentialTaxUnderpayment)}.`;

  const sections: ReportSection[] = [
    {
      id: 'bab_1_pendahuluan',
      title: 'Bab I. Identitas Wajib Pajak, Objek Penilaian, dan Ruang Lingkup',
      content: [
        `Wajib Pajak (Subjek Pajak Pengalih Saham): ${meta.taxpayerName} (NPWP: ${meta.taxpayerNpwp || '-'}), beralamat di ${meta.taxpayerAddress || '-'}.`,
        `Objek Penilaian (Entitas Saham yang Dialihkan): ${meta.companyName} (${meta.legalEntityType}), berkedudukan di ${meta.address || '-'}, dengan NPWP ${meta.npwp || '-'}.`,
        `Struktur Saham Objek Penilaian: Total saham beredar ${formatNumber(valuation.totalIssuedShares)} lembar dengan nilai nominal ${formatIdr(meta.parValuePerShare)} per lembar (Modal Disetor ${formatIdr(valuation.totalIssuedShares * meta.parValuePerShare)}). Jumlah saham yang dimiliki/dialihkan oleh Wajib Pajak sebanyak ${formatNumber(valuation.sharesTransferred)} lembar atau ${formatPct(valuation.ownershipTransferredPct)} dari total saham beredar.`,
        `Jenis Nilai (PMK Nomor 79 Tahun 2023 Pasal 5 ayat (1) huruf ${jenisNilai.code}): ${jenisNilai.officialText}.`,
        `Penggunaan Hasil Penilaian (PMK Nomor 79 Tahun 2023 Pasal 5 ayat (2) huruf ${penggunaanHasil.code}): Hasil Penilaian digunakan sebagai ${penggunaanHasil.officialText}.`,
        `Tahun Penilaian (T): ${meta.valuationYear}, dengan basis data keuangan SPT Tahunan Terakhir (Lampiran 8A) serta rujukan makroekonomi SEKI dan parameter Damodaran pada Basis T-1 (${macroBenchmark.macroReferenceYear}), mengingat tahun penilaian ${meta.valuationYear} masih berjalan sehingga angka realisasi penuh tahun ${meta.valuationYear} belum tersedia saat penilaian dilakukan.`,
        `Tanggal Transaksi / Cut-Off Penilaian: ${project.stage6.valuationDate}. Nomor Laporan Kerja: ${project.stage6.reportNumber}. Tujuan Penilaian: ${meta.valuationObjective}. Penilaian disusun dengan memisahkan kalkulasi kuantitatif deterministik dan tinjauan profesional penilai (${project.stage6.appraiserTeam}) sesuai tata cara penilaian untuk tujuan perpajakan.`,
      ].join('\n\n'),
    },
    {
      id: 'bab_2_historis',
      title: 'Bab II. Analisis Kinerja Keuangan Historis (Lampiran 8A SPT Tahunan)',
      content:
        historicalMetrics.length > 0 && latestHist && firstHist
          ? [
              `Analisis historis mencakup ${historicalMetrics.length} tahun buku (${firstHist.year}–${latestHist.year}, batas akhir SPT T-1 ${meta.lastSptYear}) berdasarkan transkrip elemen laporan keuangan Lampiran 8A SPT Tahunan.`,
              `Pada tahun buku terakhir (${latestHist.year}), Total Aset tercatat sebesar ${formatIdr(latestHist.totalAset)}, Total Liabilitas sebesar ${formatIdr(latestHist.totalLiabilitas)}, dan Total Ekuitas sebesar ${formatIdr(latestHist.totalEkuitas)}.`,
              `Margin Laba Kotor tahun ${latestHist.year} tercatat ${formatPct(latestHist.grossMarginPct)}, Margin EBITDA ${formatPct(latestHist.ebitdaMarginPct)}, dan Laba Bersih sebesar ${formatIdr(latestHist.labaBersih)} (Net Margin ${formatPct(latestHist.netMarginPct)}, ROE ${formatPct(latestHist.roePct)}).`,
            ].join('\n\n')
          : 'Data historis Lampiran 8A belum dimuat.',
    },
    {
      id: 'bab_3_makro_klu',
      title: 'Bab III. Tinjauan Makroekonomi, SEKI BI, dan Sektor Damodaran (KLU)',
      content: [
        `Objek penilaian diklasifikasikan pada KLU DJP ${macroBenchmark.klu.code} — ${macroBenchmark.klu.name}, yang disinkronkan dengan kategori SEKI Tabel VII.1/VII.2 Bank Indonesia No. ${macroBenchmark.sekiSectorId} (${macroBenchmark.sekiSectorName}) serta sektor industri Damodaran "${macroBenchmark.damodaranSector}" (Unlevered Beta Cash-Adj Basis T-1 ${macroBenchmark.macroReferenceYear}: ${(macroBenchmark.damodaranBeta?.unleveredBetaCash ?? macroBenchmark.klu.unleveredBeta).toFixed(2)}).`,
        `Menggunakan Basis T-1 (${macroBenchmark.macroReferenceYear}) untuk Tahun Penilaian T (${meta.valuationYear}), pertumbuhan PDB riil nasional (SEKI VII.2) tercatat ${formatPct(macroBenchmark.valuationMacro.gdpGrowthNationalPct)}, pertumbuhan riil sektor SEKI terkait ${formatPct(macroBenchmark.valuationMacro.sectorGrowthPct)}, inflasi IHK ${formatPct(macroBenchmark.valuationMacro.inflationPct)}, BI Rate ${formatPct(macroBenchmark.valuationMacro.biRatePct)}, suku bunga Kredit Investasi Bank Umum (SEKI I.26) ${formatPct(macroBenchmark.sekiLendingRateKiPct)}, yield SBN 10 Tahun (Rf) ${formatPct(macroBenchmark.valuationMacro.govtBond10YPct)}, dan Equity Risk Premium Indonesia Damodaran (Rating ${macroBenchmark.sovereignRating}) sebesar ${formatPct(macroBenchmark.damodaranErpRatingPct)}.`,
        costOfCapital
          ? `Berdasarkan struktur permodalan T-1 (D/E berbunga ${costOfCapital.appliedDebtToEquityPct.toFixed(1)}%, Wd ${costOfCapital.appliedWdPct.toFixed(1)}% / We ${costOfCapital.appliedWePct.toFixed(1)}%, tarif PPh Badan ${costOfCapital.corporateTaxRatePct.toFixed(1)}%), Beta Objek (re-levered Hamada) terhitung sebesar ${costOfCapital.appliedLeveredBeta.toFixed(2)} (${costOfCapital.hamadaFormulaString}). Dengan pendekatan CAPM diperoleh Cost of Equity (Ke) sebesar ${formatPct(costOfCapital.costOfEquityPct)}, Cost of Debt setelah pajak (Kd) sebesar ${formatPct(costOfCapital.costOfDebtAfterTaxPct)}, dan WACC sebesar ${formatPct(costOfCapital.waccPct)}. ${costOfCapital.taxShieldNote}`
          : '',
        `Rata-rata Margin Laba Kotor historis perusahaan sebesar ${formatPct(macroBenchmark.avgCompanyGrossMarginPct)} berada pada kategori "${macroBenchmark.grossMarginPosition.replace(/_/g, ' ')}" dibandingkan rentang sektor (${macroBenchmark.klu.typicalGrossMarginRange[0]}%–${macroBenchmark.klu.typicalGrossMarginRange[1]}%).`,
        project.stage2.analystMacroNotes
          ? `Catatan tambahan penilai: ${project.stage2.analystMacroNotes}`
          : '',
      ]
        .filter(Boolean)
        .join('\n\n'),
    },
    {
      id: 'bab_4_proforma',
      title: 'Bab IV. Asumsi dan Proyeksi Keuangan Pro-Forma (5 Tahun)',
      content:
        proForma.rows.length > 0
          ? [
              `Proyeksi pro-forma disusun mulai dari tahun dasar SPT T-1 (${proForma.baseYear}) menuju periode proyeksi 5 tahun ${proForma.rows[0].year} (Tahun Penilaian T) hingga ${proForma.rows[proForma.rows.length - 1].year}, dengan CAGR pendapatan proyeksi sebesar ${formatPct(proForma.projectedRevenueCagrPct)} dan rata-rata Margin EBITDA ${formatPct(proForma.avgProjectedEbitdaMarginPct)}.`,
              `Asumsi utama: HPP ${formatPct(project.stage3.assumptions.cogsPctOfRevenue)}, Beban Usaha ${formatPct(project.stage3.assumptions.opexPctOfRevenue)}, CapEx ${formatPct(project.stage3.assumptions.capexPctOfRevenue)}, tarif PPh Badan efektif ${formatPct(project.stage3.assumptions.effectiveTaxRatePct)}, serta pertumbuhan terminal sebesar ${formatPct(project.stage3.assumptions.terminalGrowthRatePct)}.`,
              `Pendapatan diproyeksikan meningkat menjadi ${formatIdr(proForma.rows[proForma.rows.length - 1].pendapatan)} pada tahun terminal (${proForma.rows[proForma.rows.length - 1].year}) dengan Free Cash Flow to Firm (FCFF) sebesar ${formatIdr(proForma.rows[proForma.rows.length - 1].fcff)}. Seluruh neraca pro-forma terverifikasi seimbang.`,
            ].join('\n\n')
          : 'Model proyeksi pro-forma belum tersedia.',
    },
    {
      id: 'bab_5_valuasi',
      title: 'Bab V. Penentuan Pendekatan (SE-2/PJ/2026), Kalkulasi Valuasi, dan Simpulan Nilai Pasar Wajar',
      content: [
        `Penentuan Pendekatan Penilaian & Ketersediaan Data (Lampiran SE-2/PJ/2026 — Penilaian Bisnis Kriteria II): Objek diklasifikasikan sebagai ${se2Summary.category.code} (${se2Summary.category.title}) — Kondisi ${se2Summary.condition.conditionNumber} (${se2Summary.condition.shortDescription}). Berdasarkan matriks SE-2/PJ/2026, pendekatan yang direkomendasikan adalah ${se2Summary.recommendedApproach} dan pendekatan yang ditetapkan pada KKPn adalah ${se2Summary.selectedApproach}. Kelengkapan data pendukung tercatat ${se2Summary.checkedCount} dari ${se2Summary.totalItems} item (${se2Summary.completionPct}%): Data Makro Ekonomi tersedia (${se2Summary.checkedByGroup.macro.length > 0 ? se2Summary.checkedByGroup.macro.join(', ') : 'belum dicentang'}), Data Sektor Industri tersedia (${se2Summary.checkedByGroup.industry.length > 0 ? se2Summary.checkedByGroup.industry.join(', ') : 'belum dicentang'}), dan Data Objek Penilaian tersedia (${se2Summary.checkedByGroup.object.length > 0 ? se2Summary.checkedByGroup.object.join(', ') : 'belum dicentang'}).${se2Summary.notes ? ` Catatan administrasi penilai: ${se2Summary.notes}` : ''}`,
        `Seluruh parameter biaya modal (Rf SBN 10Y, ERP Indonesia Damodaran, Beta Industri, dan Cost of Debt SEKI I.26) mengacu pada Basis T-1 (${macroBenchmark.macroReferenceYear}) untuk Tahun Penilaian T (${meta.valuationYear}).`,
        `1. Pendekatan Pendapatan (DCF / ${valuation.activeDcfMethod ?? 'FCFF'}): Cost of Equity (Ke) sebesar ${formatPct(valuation.costOfEquityPct)} dan WACC sebesar ${formatPct(valuation.waccPct)}. PV Arus Kas eksplisit ${formatIdr(valuation.pvExplicitFcff)} ditambah PV Terminal Value ${formatIdr(valuation.pvTerminalValue)} (${(valuation.terminalValuePctOfTotal ?? 0).toFixed(1)}% dari total) menghasilkan Enterprise Value ${formatIdr(valuation.dcfEnterpriseValue)}, dan setelah jembatan Kas/Utang Berbunga T-1 (Net Debt ${formatIdr(valuation.netDebt)}), Indikasi Nilai Ekuitas DCF adalah ${formatIdr(valuation.dcfEquityValue)}.`,
        `2. Pendekatan Pasar (Multiples Pembanding): Berdasarkan PER ${project.stage4.inputs.peerPerMultiple}x (${formatIdr(valuation.multiplesPerValue)}), PBV ${project.stage4.inputs.peerPbvMultiple}x (${formatIdr(valuation.multiplesPbvValue)}), dan EV/EBITDA ${project.stage4.inputs.peerEvEbitdaMultiple}x (${formatIdr(valuation.multiplesEvEbitdaEquityValue)}), rata-rata nilai ekuitas pendekatan pasar adalah ${formatIdr(valuation.multiplesBlendedEquityValue)}.`,
        `3. Pendekatan Aset (Net Tangible Asset Value / NTAV Basis T-1): Ekuitas buku T-1 ${formatIdr(valuation.bookEquityLatest)} disesuaikan harta tidak berwujud serta penyesuaian nilai wajar aset/liabilitas menghasilkan NTAV sebesar ${formatIdr(valuation.adjustedNavEquityValue)}.`,
        `4. Penyesuaian DLOC & DLOM (Waterfall Method SPI 330): Dari Indikasi Nilai Ekuitas 100% sebelum diskon (${formatIdr(valuation.indicatedEquityBeforeAdj)}), diterapkan DLOC ${formatPct(dlocPctLabel)} (${formatIdr(valuation.controlAdjustmentAmount)}) menghasilkan Marketable Minority Value sebesar ${formatIdr(valuation.marketableMinorityValue ?? valuation.indicatedEquityBeforeAdj + valuation.controlAdjustmentAmount)}, kemudian diterapkan DLOM ${formatPct(dlomPctLabel)} (${formatIdr(valuation.dlomAdjustmentAmount)}, diskon efektif kumulatif ${formatPct(valuation.totalEffectiveDiscountPct ?? dlomPctLabel)}).${valuation.isFloorSptActive ? ` Karena indikasi nilai pasca-diskon <= Rp 0, batas bawah pengaman (Safety Floor SPT) diterapkan menggunakan Nilai Buku Ekuitas T-1 sebesar ${formatIdr(valuation.floorValuePerShare ?? valuation.bookValuePerShare)}/lembar.` : ''} Nilai Pasar Wajar 100% Ekuitas ditetapkan sebesar ${formatIdr(valuation.finalFairMarketValueEquity)} atau ${formatIdr(valuation.fairValuePerShare)} per lembar saham (dari ${formatNumber(valuation.totalIssuedShares)} lembar saham beredar; Nominal ${formatIdr(valuation.parValuePerShare)}/lbr; PBV ${valuation.priceToBookRatio.toFixed(2)}x). Untuk porsi saham yang dialihkan sebanyak ${formatNumber(valuation.sharesTransferred)} lembar (${formatPct(valuation.ownershipTransferredPct)}), Nilai Pasar Wajar porsi saham tersebut adalah sebesar ${formatIdr(valuation.fairValueTransferredPortion)}.`,
      ].join('\n\n'),
    },
    {
      id: 'bab_6_pajak',
      title: 'Bab VI. Analisis Capital Gain dan Estimasi Implikasi PPh',
      content: [
        `Objek transaksi yang dianalisis adalah pengalihan ${formatNumber(project.stage5.inputs.sharesTransferred)} lembar saham (${formatPct(taxResult.ownershipTransferredPct)} kepemilikan dari total ${formatNumber(valuation.totalIssuedShares)} lembar beredar) ${meta.companyName} oleh ${meta.taxpayerName} (${taxResult.taxSubjectType === 'BADAN' ? 'Wajib Pajak Badan' : 'Wajib Pajak Orang Pribadi'}) dengan dasar hukum ${taxResult.taxRuleReference}.`,
        `Perbandingan Nilai Buku vs Nilai Wajar (FMV): Total Nilai Buku / Dasar Perolehan tercatat sebesar ${formatIdr(taxResult.totalAcquisitionCost)} (${formatIdr(taxResult.acquisitionCostPerShareUsed)}/lembar), sedangkan Total Nilai Wajar (FMV pasca-DLOC & DLOM dari Tahap 4) adalah sebesar ${formatIdr(taxResult.fairMarketValueTransferred)} (${formatIdr(taxResult.fairValuePerShareUsed)}/lembar).`,
        `Selisih antara Total Nilai Wajar (FMV) dan Total Nilai Buku menghasilkan ${taxResult.isGainBasedOnFmv ? 'Capital Gain (Objek Pajak)' : 'Selisih Nilai (Capital Loss / Impas)'} sebesar ${formatIdr(taxResult.capitalGainBasedOnFmv)} atau ${formatIdr(taxResult.gainPerShareBasedOnFmv)}/lembar (${taxResult.gainPercentageBasedOnFmv >= 0 ? '+' : ''}${formatPct(taxResult.gainPercentageBasedOnFmv)}).`,
        `${taxResult.taxRegimeExplanation} Dengan tarif efektif sebesar ${formatPct(taxResult.effectiveTaxRatePct)}, estimasi Potensi PPh Terutang atas pengalihan saham tersebut adalah sebesar ${formatIdr(taxResult.estimatedPphBasedOnFmv)}.`,
        taxResult.bracketsProgressionFmv.length > 0
          ? `Rincian alokasi lapisan tarif progresif PPh Orang Pribadi Pasal 17 UU HPP (${taxResult.bracketsProgressionFmv.length} dari 5 lapisan terpakai): ${taxResult.bracketsProgressionFmv.map((b) => `${b.label} (${b.ratePct}% × ${formatIdr(b.taxableInBracket)}) = ${formatIdr(b.taxAmountInBracket)}`).join('; ')}.`
          : '',
        taxResult.taxAuditNarrative,
      ]
        .filter(Boolean)
        .join('\n\n'),
    },
  ];

  const missingSe2All = [
    ...se2Summary.missingByGroup.macro,
    ...se2Summary.missingByGroup.industry,
    ...se2Summary.missingByGroup.object,
  ];

  const complianceNotes = [
    `Matriks SE-2/PJ/2026 (${se2Summary.category.code} — Kondisi ${se2Summary.condition.conditionNumber}): Pendekatan direkomendasikan ${se2Summary.recommendedApproach} (terpilih: ${se2Summary.selectedApproach}), kelengkapan data ${se2Summary.checkedCount}/${se2Summary.totalItems} (${se2Summary.completionPct}%).${missingSe2All.length > 0 ? ` Data yang perlu dilengkapi sebelum finalisasi KKPn: ${missingSe2All.join('; ')}.` : ' Seluruh daftar data wajib SE-2/PJ/2026 telah dicentang tersedia.'}`,
    'Pastikan kertas kerja Lampiran 8A telah dicocokkan dengan SPT Tahunan Badan asli yang telah dilaporkan.',
    'Lampirkan bukti sumber data makro (BPS, Bank Indonesia, PHEI/IBPA untuk yield SBN 10Y) pada tanggal penilaian.',
    'Dokumentasikan justifikasi pemilihan DLOM dan perusahaan pembanding (comparable companies) sesuai ketentuan PMK penilaian perpajakan.',
    'Verifikasi status afiliasi para pihak transaksi (Pasal 18 ayat (4) UU PPh) dan ketersediaan dokumen TP Doc jika relevan.',
  ];

  return { executiveSummary, sections, complianceNotes };
}

export function exportReportAsMarkdown(project: ValuationProject, session: SessionMetadata): string {
  const jenisNilai = getPmk79JenisNilaiByCode(project.metadata.pmk79JenisNilaiCode);
  const penggunaanHasil = getPmk79PenggunaanHasilByCode(project.metadata.pmk79PenggunaanHasilCode);

  const header = [
    `# LAPORAN PENILAIAN SAHAM / BISNIS UNTUK TUJUAN PERPAJAKAN`,
    '',
    `- **Nomor Laporan:** ${project.stage6.reportNumber}`,
    `- **Wajib Pajak (Pengalih):** ${project.metadata.taxpayerName} (${project.metadata.taxpayerNpwp || '-'})`,
    `- **Objek Pajak (Entitas Saham):** ${project.metadata.companyName} (${project.metadata.npwp || '-'})`,
    `- **Struktur Saham:** ${formatNumber(project.metadata.sharesOwnedOrTransferred)} dari ${formatNumber(project.metadata.totalSharesOutstanding)} lembar (${formatPct(project.metadata.totalSharesOutstanding > 0 ? (project.metadata.sharesOwnedOrTransferred / project.metadata.totalSharesOutstanding) * 100 : 0)}) · Nominal ${formatIdr(project.metadata.parValuePerShare)}/lbr`,
    `- **Jenis Nilai (PMK 79/2023 Pasal 5 ayat (1) huruf ${jenisNilai.code}):** ${jenisNilai.officialText}.`,
    `- **Penggunaan Hasil Penilaian (PMK 79/2023 Pasal 5 ayat (2) huruf ${penggunaanHasil.code}):** ${penggunaanHasil.officialText}.`,
    `- **Periode Penilaian:** Tahun Penilaian T (${project.metadata.valuationYear}) · Basis Data SPT & Makro/Damodaran T-1 (${project.metadata.lastSptYear})`,
    `- **Tanggal Penilaian:** ${project.stage6.valuationDate}`,
    `- **Tim Penilai:** ${project.stage6.appraiserTeam}`,
    `- **Diekspor Oleh:** ${session.fullName} (${session.username} · ${session.role}) pada ${formatDateTimeId(new Date().toISOString())}`,
    '',
    '---',
    '',
    '## Ringkasan Eksekutif',
    '',
    project.stage6.executiveSummary,
    '',
  ];

  const body = project.stage6.sections.flatMap((sec) => [`## ${sec.title}`, '', sec.content, '']);
  const notes =
    project.stage6.complianceNotes.length > 0
      ? [
          '---',
          '',
          '## Catatan Kepatuhan & Kelengkapan Kertas Kerja',
          '',
          ...project.stage6.complianceNotes.map((n, i) => `${i + 1}. ${n}`),
        ]
      : [];

  const admin = resolveReportSignerAdmin(project);
  const signatureMd: string[] = [
    '',
    '---',
    '',
    '## Lembar Pengesahan Tim Penilai',
    '',
    `${admin.kotaKkpn || 'Jakarta'}, ${admin.tanggalKkpn || '-'}`,
    '',
    '| Anggota Tim | Ketua Tim | Supervisor |',
    '| :--- | :--- | :--- |',
    '| *(Ditandatangani secara elektronik)* | *(Ditandatangani secara elektronik)* | *(Ditandatangani secara elektronik)* |',
    `| **${admin.anggotaTimName || '........................'}** | **${admin.ketuaTimName || '........................'}** | **${admin.supervisorName || '........................'}** |`,
  ];

  signatureMd.push(
    '',
    'Mengetahui,',
    '',
    `${admin.pejabatMengetahuiJabatan?.trim() || 'Kepala Kantor Pelayanan Pajak'}`,
    '',
    '*(Ditandatangani secara elektronik)*',
    '',
    `**${admin.pejabatMengetahuiName?.trim() || '........................'}**`
  );

  return [...header, ...body, ...notes, ...signatureMd].join('\n');
}

export function exportReportAsHtml(
  project: ValuationProject,
  session: SessionMetadata,
  snapshot?: ComputedPipelineSnapshot
): string {
  void session;
  const cover = buildLpnCoverModel(project);
  const frontMatter = buildLpnFrontMatterModel(project, snapshot);
  const pend = frontMatter.pendahuluan;
  const rn = pend.ringkasanNilai;
  const b2 = frontMatter.bagianII;
  const obj = b2.informasiObjekPenilaian;
  const b4 = frontMatter.bagianIV;

  const esc = (s: string | undefined | null) =>
    String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br/>');

  const coverHtml = `
  <section class="lpn-cover-page">
    <div class="lpn-cover-frame">
      <div class="lpn-cover-logo-wrap">
        <img src="${cover.logoDataUri}" alt="Lambang Kementerian Keuangan Republik Indonesia" class="lpn-cover-logo" />
      </div>

      <div class="lpn-cover-bars">
        <div class="lpn-bar lpn-bar-deco-top"></div>
        <div class="lpn-bar lpn-bar-title">${esc(cover.judulLaporan)}</div>
        <div class="lpn-bar lpn-bar-number">${esc(cover.nomorLaporanLine)}</div>
        <div class="lpn-bar lpn-bar-deco-bottom"></div>
      </div>

      <div class="lpn-cover-box">
        <table class="lpn-cover-table">
          <tbody>
            <tr>
              <td class="lpn-lbl">Tanggal Laporan</td>
              <td class="lpn-col">:</td>
              <td class="lpn-val">${esc(cover.tanggalLaporan)}</td>
            </tr>
            <tr>
              <td class="lpn-lbl">Nama Wajib Pajak</td>
              <td class="lpn-col">:</td>
              <td class="lpn-val">${esc(cover.namaWajibPajak)}</td>
            </tr>
            <tr>
              <td class="lpn-lbl">NPWP</td>
              <td class="lpn-col">:</td>
              <td class="lpn-val">${esc(cover.npwpWajibPajak)}</td>
            </tr>
            <tr>
              <td class="lpn-lbl">Objek Penilaian</td>
              <td class="lpn-col">:</td>
              <td class="lpn-val">${esc(cover.objekPenilaian)}</td>
            </tr>
          </tbody>
        </table>
        <div class="lpn-cover-divider"></div>
        <table class="lpn-cover-table">
          <tbody>
            <tr>
              <td class="lpn-lbl">Tanggal Penilaian</td>
              <td class="lpn-col">:</td>
              <td class="lpn-val">${esc(cover.tanggalPenilaian)}</td>
            </tr>
            <tr>
              <td class="lpn-lbl">Untuk Tahun Pajak</td>
              <td class="lpn-col">:</td>
              <td class="lpn-val">${esc(cover.untukTahunPajak)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="lpn-cover-footer">
        <div>KEMENTERIAN KEUANGAN REPUBLIK INDONESIA</div>
        <div>DIREKTORAT JENDERAL PAJAK</div>
        <div>${esc(cover.kanwilDjpUpper)}</div>
        <div>${esc(cover.unitKerjaUpper)}</div>
        <div style="margin-top:2px;">TAHUN ${esc(cover.tahunLaporan)}</div>
      </div>
    </div>
  </section>`;

  const tocHtml = `
  <section class="lpn-toc-page">
    <div>
      <h2 class="lpn-toc-title">DAFTAR ISI</h2>
      <div class="lpn-toc-list">
        ${frontMatter.tocEntries
          .map((e) => {
            const cls = e.level === 1 ? 'lpn-toc-row lpn-toc-l1' : 'lpn-toc-row lpn-toc-l2';
            const codeSpan = e.code
              ? `<span class="${e.level === 1 ? 'lpn-toc-code-l1' : 'lpn-toc-code-l2'}">${esc(e.code)}</span>`
              : '';
            const leader =
              e.page !== null
                ? `<span class="lpn-toc-dots"></span><span class="lpn-toc-pg">${e.page}</span>`
                : `<span class="lpn-toc-spacer"></span>`;
            return `<div class="${cls}"><span class="lpn-toc-label">${codeSpan}<span>${esc(e.title)}</span></span>${leader}</div>`;
          })
          .join('')}
      </div>
    </div>
  </section>`;

  const renderLetterListHtml = (items: Array<{ letter: string; text: string }>) =>
    items
      .map(
        (it) =>
          `<div class="lpn-list-row"><span class="lpn-list-idx">${esc(it.letter)}</span><span class="lpn-list-txt">${esc(it.text)}</span></div>`
      )
      .join('');

  const renderNumberListHtml = (items: Array<{ num: number; text: string }>) =>
    items
      .map(
        (it) =>
          `<div class="lpn-list-row lpn-num-row"><span class="lpn-list-idx">${it.num}.</span><span class="lpn-list-txt">${esc(it.text)}</span></div>`
      )
      .join('');

  const pendahuluanPagesHtml = `
  <!-- Halaman 1: I. PENDAHULUAN (A. Sertifikasi Nilai & B. Ringkasan Nilai) -->
  <section class="lpn-body-page">
    <div class="lpn-body-content">
      <div class="lpn-sec-h1"><span class="lpn-sec-code">I.</span><span>PENDAHULUAN</span></div>

      <div class="lpn-sub-block">
        <div class="lpn-sec-h2"><span class="lpn-sec-code">A.</span><span>Sertifikasi Nilai</span></div>
        <div class="lpn-sub-indent">
          <p class="lpn-para">${esc(pend.sertifikasiLead)}</p>
          ${renderLetterListHtml(pend.sertifikasiItems)}
        </div>
      </div>

      <div class="lpn-sub-block">
        <div class="lpn-sec-h2"><span class="lpn-sec-code">B.</span><span>Ringkasan Nilai</span></div>
        <div class="lpn-sub-indent">
          <table class="lpn-kv-table">
            <tbody>
              <tr>
                <td class="lpn-kv-lbl">Objek Penilaian</td>
                <td class="lpn-kv-col">:</td>
                <td class="lpn-kv-val">${esc(rn.objekPenilaian)}</td>
              </tr>
              <tr>
                <td class="lpn-kv-lbl lpn-kv-gap">Lokasi Objek Penilaian</td>
                <td class="lpn-kv-col lpn-kv-gap">:</td>
                <td class="lpn-kv-val lpn-kv-gap">${esc(rn.lokasiObjekPenilaian)}</td>
              </tr>
              <tr>
                <td colspan="3" class="lpn-kv-subhead">Atas Nama Wajib Pajak,</td>
              </tr>
              <tr>
                <td class="lpn-kv-lbl">NPWP</td>
                <td class="lpn-kv-col">:</td>
                <td class="lpn-kv-val">${esc(rn.wpNpwp)}</td>
              </tr>
              <tr>
                <td class="lpn-kv-lbl">Nama</td>
                <td class="lpn-kv-col">:</td>
                <td class="lpn-kv-val">${esc(rn.wpNama)}</td>
              </tr>
              <tr>
                <td class="lpn-kv-lbl lpn-kv-gap">Alamat</td>
                <td class="lpn-kv-col lpn-kv-gap">:</td>
                <td class="lpn-kv-val lpn-kv-gap">${esc(rn.wpAlamat)}</td>
              </tr>
              <tr>
                <td class="lpn-kv-lbl lpn-kv-gap-sm">Gambaran Umum</td>
                <td class="lpn-kv-col lpn-kv-gap-sm">:</td>
                <td class="lpn-kv-val lpn-kv-gap-sm lpn-justify">${esc(rn.gambaranUmum)}</td>
              </tr>
              <tr>
                <td class="lpn-kv-lbl">Tanggal Penilaian</td>
                <td class="lpn-kv-col">:</td>
                <td class="lpn-kv-val">${esc(rn.tanggalPenilaian)}</td>
              </tr>
            </tbody>
          </table>

          <div class="lpn-kesimpulan-box">
            <div class="lpn-kesimpulan-title">${esc(rn.kesimpulanJudul)}</div>
            <div class="lpn-kesimpulan-sub">${esc(rn.kesimpulanSubjudul)}</div>
            <div class="lpn-kesimpulan-val">${esc(rn.kesimpulanNilaiFormatted)}</div>
            <div class="lpn-kesimpulan-terbilang">${esc(rn.kesimpulanNilaiTerbilang)}</div>
          </div>
        </div>
      </div>
    </div>
    <div class="lpn-page-footer">1</div>
  </section>

  <!-- Halaman 2: C. Pernyataan dan Syarat yang Membatasi -->
  <section class="lpn-body-page">
    <div class="lpn-body-content lpn-compact">
      <div class="lpn-sec-h2"><span class="lpn-sec-code">C.</span><span>Pernyataan dan Syarat yang Membatasi</span></div>
      <div class="lpn-sub-indent">
        <div class="lpn-list-row"><span class="lpn-list-idx">1.</span><span class="lpn-list-txt">${esc(pend.pernyataanPembatas.butir1Lead)}</span></div>
        <div class="lpn-nested-indent">
          ${renderLetterListHtml(pend.pernyataanPembatas.butir1Items)}
        </div>
        <div class="lpn-list-row" style="margin-top:8px;"><span class="lpn-list-idx">2.</span><span class="lpn-list-txt">${esc(pend.pernyataanPembatas.butir2Lead)}</span></div>
        <div class="lpn-nested-indent">
          ${renderLetterListHtml(pend.pernyataanPembatas.butir2Items)}
        </div>
      </div>
    </div>
    <div class="lpn-page-footer">2</div>
  </section>

  <!-- Halaman 3: D. Dasar Penugasan, E. Peninjauan Lapangan, F. Data dan Informasi -->
  <section class="lpn-body-page">
    <div class="lpn-body-content">
      <div class="lpn-sub-block">
        <div class="lpn-sec-h2"><span class="lpn-sec-code">D.</span><span>Dasar Penugasan dan Tujuan Penilaian</span></div>
        <div class="lpn-sub-indent">
          ${renderNumberListHtml(pend.dasarPenugasan.items)}
        </div>
      </div>

      <div class="lpn-sub-block">
        <div class="lpn-sec-h2"><span class="lpn-sec-code">E.</span><span>Peninjauan Lapangan dan Tanggal Penilaian</span></div>
        <div class="lpn-sub-indent">
          ${renderNumberListHtml(pend.peninjauanLapangan.items)}
        </div>
      </div>

      <div class="lpn-sub-block">
        <div class="lpn-sec-h2"><span class="lpn-sec-code">F.</span><span>Data dan Informasi yang Digunakan</span></div>
        <div class="lpn-sub-indent">
          <p class="lpn-para">${esc(pend.dataDigunakan.lead)}</p>
          ${renderNumberListHtml(pend.dataDigunakan.items)}
        </div>
      </div>
    </div>
    <div class="lpn-page-footer">3</div>
  </section>

  <!-- Halaman 4: G. Daftar Istilah -->
  <section class="lpn-body-page">
    <div class="lpn-body-content">
      <div class="lpn-sec-h2"><span class="lpn-sec-code">G.</span><span>Daftar Istilah</span></div>
      <div class="lpn-sub-indent">
        ${renderNumberListHtml(pend.daftarIstilah.items)}
      </div>
    </div>
    <div class="lpn-page-footer">4</div>
  </section>`;

  const renderProfileTableHtml = (rows: Array<{ label: string; value: string }>, lblWidthPct = 36) => `
    <table class="lpn-grid-tbl">
      <tbody>
        ${rows
          .map(
            (r) => `
          <tr>
            <td class="lpn-grid-lbl" style="width:${lblWidthPct}%;">${esc(r.label)}</td>
            <td class="lpn-grid-val" style="width:${100 - lblWidthPct}%;">${esc(r.value)}</td>
          </tr>`
          )
          .join('')}
      </tbody>
    </table>`;

  const financialTableHtml =
    obj.financialYears.length > 0
      ? `
      <div class="lpn-sub-label">3. Ringkasan Posisi Keuangan dan Kinerja Historis (dalam Rupiah, kecuali rasio)</div>
      <table class="lpn-grid-tbl">
        <thead>
          <tr class="lpn-grid-head">
            <th style="text-align:left;">Pos Keuangan / Rasio Kunci</th>
            ${obj.financialYears.map((yr) => `<th style="text-align:right;white-space:nowrap;">Tahun ${yr}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${obj.financialRows
            .map(
              (r) => `
            <tr class="${r.isBold ? 'lpn-grid-bold' : ''}">
              <td>${esc(r.label)}</td>
              ${r.values.map((v) => `<td style="text-align:right;white-space:nowrap;">${esc(v)}</td>`).join('')}
            </tr>`
            )
            .join('')}
        </tbody>
      </table>
      <p class="lpn-para" style="margin-top:6px;">${esc(obj.kondisiUsahaNote)}</p>`
      : '';

  const b3 = frontMatter.bagianIII;
  const ratioTableCompactClass =
    b3.objekPenilaian.ratioYears.length > 3 ? 'lpn-grid-tbl lpn-grid-tbl-compact' : 'lpn-grid-tbl';

  const macroTableHtml = `
    <div class="lpn-sub-label">Ringkasan Indikator Ekonomi Makro Indonesia (Basis T-1 Tahun ${b3.referenceYear})</div>
    <table class="lpn-grid-tbl">
      <thead>
        <tr class="lpn-grid-head">
          <th style="width:46%;text-align:left;">Indikator Ekonomi Makro</th>
          <th style="width:22%;text-align:right;white-space:nowrap;">Nilai Basis T-1</th>
          <th style="width:32%;text-align:left;">Sumber Data</th>
        </tr>
      </thead>
      <tbody>
        ${b3.ekonomiMakro.indicatorRows
          .map(
            (r) => `
          <tr>
            <td>${esc(r.indicator)}</td>
            <td style="text-align:right;font-weight:700;white-space:nowrap;">${esc(r.value)}</td>
            <td>${esc(r.source)}</td>
          </tr>`
          )
          .join('')}
      </tbody>
    </table>`;

  const ratioTableHtml =
    b3.objekPenilaian.ratioYears.length > 0
      ? `
    <div class="lpn-sub-label">Ringkasan Rasio Keuangan Historis Objek Penilaian</div>
    <table class="${ratioTableCompactClass}">
      <thead>
        <tr class="lpn-grid-head">
          <th style="text-align:left;">Indikator Rasio Keuangan</th>
          ${b3.objekPenilaian.ratioYears
            .map((yr) => `<th style="text-align:right;white-space:nowrap;">${yr}</th>`)
            .join('')}
        </tr>
      </thead>
      <tbody>
        ${b3.objekPenilaian.ratioRows
          .map((r) =>
            r.isSectionHeader
              ? `<tr class="lpn-grid-sec"><td colspan="${b3.objekPenilaian.ratioYears.length + 1}">${esc(r.label)}</td></tr>`
              : `<tr class="${r.isBold ? 'lpn-grid-bold' : ''}">
                  <td>${esc(r.label)}</td>
                  ${r.values.map((v) => `<td style="text-align:right;white-space:nowrap;">${esc(v)}</td>`).join('')}
                </tr>`
          )
          .join('')}
      </tbody>
    </table>`
      : '';

  const sectorSummaryTableHtml =
    b3.sektorIndustri.sectorSummaryRows.length > 0
      ? `
    <div class="lpn-sub-label">Ringkasan Parameter Sektor Industri dan Siklus Hidup Bisnis</div>
    ${renderProfileTableHtml(b3.sektorIndustri.sectorSummaryRows, 42)}`
      : '';

  const fiveForcesTableHtml =
    b3.sektorIndustri.fiveForcesRows.length > 0
      ? `
    <div class="lpn-sub-label">Matriks Analisis Persaingan Industri (Five Forces Porter)</div>
    <table class="lpn-grid-tbl">
      <thead>
        <tr class="lpn-grid-head">
          <th style="width:26%;text-align:left;">Aspek Kekuatan Persaingan</th>
          <th style="width:18%;text-align:center;">Tingkat Tekanan</th>
          <th style="width:56%;text-align:left;">Faktor Utama dan Implikasi bagi Entitas</th>
        </tr>
      </thead>
      <tbody>
        ${b3.sektorIndustri.fiveForcesRows
          .map(
            (r) => `
          <tr>
            <td class="lpn-grid-bold-cell">${esc(r.aspect)}</td>
            <td style="text-align:center;font-weight:700;">${esc(r.intensity)}</td>
            <td class="lpn-grid-val">${esc(r.keyFactorsAndImplication)}</td>
          </tr>`
          )
          .join('')}
      </tbody>
    </table>`
      : '';

  const swotMatrixHtml = b3.sektorIndustri.swotMatrix
    ? `
    <div class="lpn-sub-label">Matriks Analisis Kekuatan, Kelemahan, Peluang, dan Ancaman (SWOT)</div>
    <table class="lpn-grid-tbl" style="table-layout:fixed;">
      <tbody>
        <tr class="lpn-grid-head">
          <th style="width:50%;text-align:left;">Kekuatan (Strengths)</th>
          <th style="width:50%;text-align:left;">Kelemahan (Weaknesses)</th>
        </tr>
        <tr>
          <td>
            <ul class="lpn-swot-list">
              ${b3.sektorIndustri.swotMatrix.strengths.map((pt) => `<li>${esc(pt)}</li>`).join('')}
            </ul>
          </td>
          <td>
            <ul class="lpn-swot-list">
              ${b3.sektorIndustri.swotMatrix.weaknesses.map((pt) => `<li>${esc(pt)}</li>`).join('')}
            </ul>
          </td>
        </tr>
        <tr class="lpn-grid-head">
          <th style="width:50%;text-align:left;">Peluang (Opportunities)</th>
          <th style="width:50%;text-align:left;">Ancaman (Threats)</th>
        </tr>
        <tr>
          <td>
            <ul class="lpn-swot-list">
              ${b3.sektorIndustri.swotMatrix.opportunities.map((pt) => `<li>${esc(pt)}</li>`).join('')}
            </ul>
          </td>
          <td>
            <ul class="lpn-swot-list">
              ${b3.sektorIndustri.swotMatrix.threats.map((pt) => `<li>${esc(pt)}</li>`).join('')}
            </ul>
          </td>
        </tr>
      </tbody>
    </table>`
    : '';

  const bagianIIIPagesHtml = `
  <!-- Halaman 7: III. ANALISIS DATA — A. Analisis Ekonomi Makro (Nomor 33) -->
  <section class="lpn-body-page">
    <div class="lpn-body-content">
      <div class="lpn-sec-h1"><span class="lpn-sec-code">III.</span><span>ANALISIS DATA</span></div>
      <div class="lpn-sub-block">
        <div class="lpn-sec-h2"><span class="lpn-sec-code">A.</span><span>Analisis Ekonomi Makro</span></div>
        <div class="lpn-sub-indent">
          ${b3.ekonomiMakro.paragraphs.map((p) => `<p class="lpn-para">${esc(p)}</p>`).join('')}
          ${macroTableHtml}
        </div>
      </div>
    </div>
    <div class="lpn-page-footer">7</div>
  </section>

  <!-- Halaman 8: III.B. Analisis Sektor Industri (Nomor 34) -->
  <section class="lpn-body-page">
    <div class="lpn-body-content">
      <div class="lpn-sec-h2"><span class="lpn-sec-code">B.</span><span>Analisis Sektor Industri</span></div>
      <div class="lpn-sub-indent">
        <div class="lpn-sub-label">1. Gambaran Umum Sektor dan Siklus Hidup Bisnis</div>
        ${b3.sektorIndustri.overviewParagraphs.map((p) => `<p class="lpn-para">${esc(p)}</p>`).join('')}
        <p class="lpn-para">${esc(b3.sektorIndustri.siklusHidupParagraph)}</p>
        ${sectorSummaryTableHtml}

        <div class="lpn-sub-label">2. Analisis Persaingan Industri (Five Forces Porter)</div>
        ${b3.sektorIndustri.fiveForcesParagraphs.map((p) => `<p class="lpn-para">${esc(p)}</p>`).join('')}
        ${fiveForcesTableHtml}

        <div class="lpn-sub-label">3. Analisis Kekuatan, Kelemahan, Peluang, dan Ancaman (SWOT)</div>
        ${b3.sektorIndustri.swotParagraphs.map((p) => `<p class="lpn-para">${esc(p)}</p>`).join('')}
        ${swotMatrixHtml}
      </div>
    </div>
    <div class="lpn-page-footer">8</div>
  </section>

  <!-- Halaman 9: III.C. Analisis Objek Penilaian (Nomor 35) -->
  <section class="lpn-body-page">
    <div class="lpn-body-content">
      <div class="lpn-sec-h2"><span class="lpn-sec-code">C.</span><span>Analisis Objek Penilaian</span></div>
      <div class="lpn-sub-indent">
        ${b3.objekPenilaian.performanceParagraphs.map((p) => `<p class="lpn-para">${esc(p)}</p>`).join('')}
        ${ratioTableHtml}
        ${b3.objekPenilaian.ratioInterpretationParagraphs.map((p) => `<p class="lpn-para" style="margin-top:6px;">${esc(p)}</p>`).join('')}
      </div>
    </div>
    <div class="lpn-page-footer">9</div>
  </section>

  <!-- Halaman 10: III.D. Analisis Lainnya (Nomor 36) -->
  <section class="lpn-body-page">
    <div class="lpn-body-content">
      <div class="lpn-sec-h2"><span class="lpn-sec-code">D.</span><span>Analisis Lainnya</span></div>
      <div class="lpn-sub-indent">
        ${b3.analisisLainnya.paragraphs.map((p) => `<p class="lpn-para">${esc(p)}</p>`).join('')}
      </div>
    </div>
    <div class="lpn-page-footer">10</div>
  </section>`;

  const bagianIVSummaryTableHtml = `
    <div class="lpn-sub-label">Ringkasan Parameter dan Hasil Perhitungan Penilaian</div>
    <table class="lpn-grid-tbl">
      <tbody>
        ${b4.prosesPenilaian.summaryRows
          .map((r, idx) => {
            const isLast = idx === b4.prosesPenilaian.summaryRows.length - 1;
            return `
          <tr class="${isLast ? 'lpn-grid-bold' : ''}">
            <td class="lpn-grid-lbl" style="width:44%;">${esc(r.label)}</td>
            <td class="lpn-grid-val" style="width:56%;">${esc(r.value)}</td>
          </tr>`;
          })
          .join('')}
      </tbody>
    </table>`;

  const bagianIVSignatureHtml = `
    <div class="sig-wrap" style="margin-top:22px;">
      <div style="text-align:center;font-weight:700;font-size:11pt;line-height:1.15;margin-bottom:10px;">Tim Penilai</div>
      <table class="sig-grid">
        <tr>
          <td class="sig-col">
            <div class="sig-role">Anggota Tim</div>
            <div class="sig-space"></div>
            <div class="sig-tte">Ditandatangani secara elektronik</div>
            <div class="sig-name">${esc(b4.pengesahan.anggotaName)}</div>
          </td>
          <td class="sig-col">
            <div class="sig-role">Ketua Tim</div>
            <div class="sig-space"></div>
            <div class="sig-tte">Ditandatangani secara elektronik</div>
            <div class="sig-name">${esc(b4.pengesahan.ketuaName)}</div>
          </td>
          <td class="sig-col">
            <div class="sig-role">Supervisor</div>
            <div class="sig-space"></div>
            <div class="sig-tte">Ditandatangani secara elektronik</div>
            <div class="sig-name">${esc(b4.pengesahan.supervisorName)}</div>
          </td>
        </tr>
      </table>

      <table class="sig-grid" style="margin-top:26px;">
        <tr>
          <td style="width:50%;text-align:left;vertical-align:top;padding:4px 8px 4px 0;">
            <div class="sig-date">Mengetahui,</div>
            <div class="sig-role">${esc(b4.pengesahan.mengetahuiJabatan)}</div>
            <div class="sig-space"></div>
            <div class="sig-tte">Ditandatangani secara elektronik</div>
            <div class="sig-name">${esc(b4.pengesahan.mengetahuiName)}</div>
          </td>
          <td style="width:50%;"></td>
        </tr>
      </table>
    </div>`;

  const bagianIVPagesHtml = `
  <!-- Halaman 11: IV. PENILAIAN — A. Proses Penilaian (Nomor 37 s.d. 41) -->
  <section class="lpn-body-page">
    <div class="lpn-body-content">
      <div class="lpn-sec-h1"><span class="lpn-sec-code">IV.</span><span>PENILAIAN</span></div>
      <div class="lpn-sub-block">
        <div class="lpn-sec-h2"><span class="lpn-sec-code">A.</span><span>Proses Penilaian</span></div>
        <div class="lpn-sub-indent">
          <p class="lpn-para lpn-first-indent">${esc(b4.prosesPenilaian.paragrafPembuka)}</p>
          <p class="lpn-para lpn-first-indent">${esc(b4.prosesPenilaian.paragrafPendekatanMetode)}</p>
          ${b4.prosesPenilaian.pelaksanaanParagraphs
            .map((p) => `<p class="lpn-para lpn-first-indent">${esc(p)}</p>`)
            .join('')}
          ${bagianIVSummaryTableHtml}
        </div>
      </div>
    </div>
    <div class="lpn-page-footer">11</div>
  </section>

  <!-- Halaman 12: IV.B. Kesimpulan Nilai & Pengesahan Tim Penilai + Mengetahui (Nomor 42 s.d. 46) -->
  <section class="lpn-body-page lpn-last-page">
    <div class="lpn-body-content">
      <div class="lpn-sec-h2"><span class="lpn-sec-code">B.</span><span>Kesimpulan Nilai</span></div>
      <div class="lpn-sub-indent">
        <p class="lpn-para lpn-first-indent">${esc(b4.kesimpulanNilai.statementParagraph)}</p>
        <div class="lpn-kesimpulan-box">
          <div class="lpn-kesimpulan-val">${esc(b4.kesimpulanNilai.nilaiFormatted)}</div>
          <div class="lpn-kesimpulan-terbilang">${esc(b4.kesimpulanNilai.nilaiTerbilang)}</div>
        </div>
      </div>
      ${bagianIVSignatureHtml}
    </div>
    <div class="lpn-page-footer">12</div>
  </section>`;

  const renderAhuTableHtml = (ahuTable: LpnAhuTableModel | null): string => {
    if (!ahuTable) return '';
    return `
      <div class="lpn-ahu-wrap">
        <div class="lpn-ahu-title">${esc(ahuTable.title)}</div>
        <table class="lpn-ahu-tbl">
          <colgroup>
            <col style="width:3%;" />
            <col style="width:12%;" />
            <col style="width:13%;" />
            <col style="width:11%;" />
            <col style="width:7%;" />
            <col style="width:8%;" />
            <col style="width:11%;" />
            <col style="width:4.5%;" />
            <col style="width:7%;" />
            <col style="width:8%;" />
            <col style="width:11%;" />
            <col style="width:4.5%;" />
          </colgroup>
          <thead>
            <tr>
              <th rowspan="3">No</th>
              <th rowspan="3">Nama Pemegang Saham</th>
              <th rowspan="3">Alamat</th>
              <th rowspan="3">NPWP</th>
              <th colspan="4">${esc(ahuTable.akta1GroupTitle)}</th>
              <th colspan="4">${esc(ahuTable.akta2GroupTitle)}</th>
            </tr>
            <tr>
              <th colspan="4">${esc(ahuTable.akta1DateDisplay)}</th>
              <th colspan="4">${esc(ahuTable.akta2DateDisplay)}</th>
            </tr>
            <tr>
              <th>Jabatan</th>
              <th>Jml Saham (Lembar)</th>
              <th>Modal Disetor (Rp)</th>
              <th>%</th>
              <th>Jabatan</th>
              <th>Jml Saham (Lembar)</th>
              <th>Modal Disetor (Rp)</th>
              <th>%</th>
            </tr>
          </thead>
          <tbody>
            ${ahuTable.rows
              .map((r) => {
                const rowClass =
                  r.highlightRole === 'menyerahkan'
                    ? ' class="lpn-ahu-highlight-menyerahkan"'
                    : r.highlightRole === 'menerima'
                      ? ' class="lpn-ahu-highlight-menerima"'
                      : r.isHighlighted
                        ? ' class="lpn-ahu-highlight"'
                        : '';
                return `
              <tr${rowClass}>
                <td class="lpn-ahu-c">${r.no}</td>
                <td class="lpn-ahu-l">${esc(r.nama)}</td>
                <td class="lpn-ahu-l">${esc(r.alamat)}</td>
                <td class="lpn-ahu-c lpn-ahu-npwp">${esc(r.npwp)}</td>
                <td class="lpn-ahu-l">${esc(r.jabatan1)}</td>
                <td class="lpn-ahu-r">${esc(r.saham1)}</td>
                <td class="lpn-ahu-r">${esc(r.modal1)}</td>
                <td class="lpn-ahu-r">${esc(r.persen1)}</td>
                <td class="lpn-ahu-l">${esc(r.jabatan2)}</td>
                <td class="lpn-ahu-r">${esc(r.saham2)}</td>
                <td class="lpn-ahu-r">${esc(r.modal2)}</td>
                <td class="lpn-ahu-r">${esc(r.persen2)}</td>
              </tr>`;
              })
              .join('')}
            <tr class="lpn-ahu-total">
              <td colspan="4" class="lpn-ahu-c">Total</td>
              <td></td>
              <td class="lpn-ahu-r">${esc(ahuTable.totalSaham1)}</td>
              <td class="lpn-ahu-r">${esc(ahuTable.totalModal1)}</td>
              <td class="lpn-ahu-r">${esc(ahuTable.totalPersen1)}</td>
              <td></td>
              <td class="lpn-ahu-r">${esc(ahuTable.totalSaham2)}</td>
              <td class="lpn-ahu-r">${esc(ahuTable.totalModal2)}</td>
              <td class="lpn-ahu-r">${esc(ahuTable.totalPersen2)}</td>
            </tr>
          </tbody>
        </table>
      </div>`;
  };

  const bagianIIPagesHtml = `
  <!-- Halaman 5: II. INFORMASI TRANSAKSI, WAJIB PAJAK, DAN OBJEK PENILAIAN (A & B — Nomor 30 & 31) -->
  <section class="lpn-body-page">
    <div class="lpn-body-content">
      <div class="lpn-sec-h1"><span class="lpn-sec-code">II.</span><span>INFORMASI TRANSAKSI, WAJIB PAJAK, DAN OBJEK PENILAIAN</span></div>

      <div class="lpn-sub-block">
        <div class="lpn-sec-h2"><span class="lpn-sec-code">A.</span><span>Informasi Transaksi</span></div>
        <div class="lpn-sub-indent">
          ${renderNumberListHtml(b2.informasiTransaksi.items.slice(0, 1))}
          ${renderAhuTableHtml(b2.informasiTransaksi.ahuTable)}
          ${renderNumberListHtml(b2.informasiTransaksi.items.slice(1))}
        </div>
      </div>

      <div class="lpn-sub-block">
        <div class="lpn-sec-h2"><span class="lpn-sec-code">B.</span><span>Informasi Wajib Pajak</span></div>
        <div class="lpn-sub-indent">
          <p class="lpn-para">${esc(b2.informasiWajibPajak.intro)}</p>
          ${renderProfileTableHtml(b2.informasiWajibPajak.rows, 34)}
        </div>
      </div>
    </div>
    <div class="lpn-page-footer">5</div>
  </section>

  <!-- Halaman 6: II.C. Informasi Objek Penilaian (Nomor 32) -->
  <section class="lpn-body-page">
    <div class="lpn-body-content">
      <div class="lpn-sec-h2"><span class="lpn-sec-code">C.</span><span>Informasi Objek Penilaian</span></div>
      <div class="lpn-sub-indent">
        <p class="lpn-para">${esc(obj.intro)}</p>
        <div class="lpn-sub-label">1. Profil Entitas Objek Penilaian</div>
        ${renderProfileTableHtml(obj.identitasRows, 38)}
        <div class="lpn-sub-label">2. Struktur Modal dan Porsi Saham yang Dinilai</div>
        ${renderProfileTableHtml(obj.strukturSahamRows, 38)}
        ${financialTableHtml}
      </div>
    </div>
    <div class="lpn-page-footer">6</div>
  </section>`;

  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Laporan Penilaian Bisnis - ${esc(project.metadata.companyName)}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm 15mm; }
    * { box-sizing: border-box; }
    html, body { font-family: Arial, Helvetica, sans-serif; font-size: 11pt; line-height: 1.15; color: #000000; margin: 0; padding: 0; background: #fff; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }

    /* Cover Resmi LPn Bisnis Kriteria II (SE-2/PJ/2026) — Tanpa Nomor Halaman */
    .lpn-cover-page {
      width: 100%;
      max-width: 820px;
      margin: 0 auto;
      page-break-after: always;
      break-after: page;
    }
    .lpn-cover-frame {
      border: 4px double #000000;
      min-height: 263mm;
      padding: 28px 10px 30px 10px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      background: #ffffff;
      color: #000000;
    }
    .lpn-cover-logo-wrap { text-align: center; padding-top: 8px; padding-bottom: 18px; }
    .lpn-cover-logo { width: 150px; height: 143px; object-fit: contain; display: inline-block; }
    .lpn-cover-bars { width: 100%; }
    .lpn-bar {
      width: 100%;
      background: #000000 !important;
      color: #ffffff !important;
      text-align: center;
      font-weight: 700;
      margin-bottom: 7px;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .lpn-bar:last-child { margin-bottom: 0; }
    .lpn-bar-deco-top { height: 18px; }
    .lpn-bar-title { font-size: 21pt; letter-spacing: 0.04em; text-transform: uppercase; padding: 9px 14px; line-height: 1.15; }
    .lpn-bar-number { font-size: 13pt; padding: 7px 14px; line-height: 1.15; }
    .lpn-bar-deco-bottom { height: 12px; }
    .lpn-cover-box { margin: 34px 36px; border: 3px double #000000; background: #ffffff; }
    .lpn-cover-table { width: 100%; border-collapse: collapse; font-size: 11pt; line-height: 1.15; font-weight: 700; color: #000000; }
    .lpn-cover-table td { vertical-align: top; padding: 7px 6px; line-height: 1.15; }
    .lpn-cover-table td.lpn-lbl { width: 185px; padding-left: 14px; }
    .lpn-cover-table td.lpn-col { width: 14px; text-align: center; }
    .lpn-cover-table td.lpn-val { padding-right: 14px; }
    .lpn-cover-divider { border-top: 1px solid #000000; }
    .lpn-cover-footer { text-align: center; font-size: 15pt; font-weight: 700; line-height: 1.15; text-transform: uppercase; color: #000000; padding: 18px 14px 10px 14px; }
    .lpn-cover-footer div { margin-bottom: 4px; }

    /* Halaman Daftar Isi — Tanpa Nomor Halaman */
    .lpn-toc-page {
      width: 100%;
      max-width: 820px;
      min-height: 263mm;
      margin: 0 auto;
      padding: 12px 10px;
      page-break-after: always;
      break-after: page;
    }
    .lpn-toc-title { text-align: center; font-size: 13pt; line-height: 1.15; font-weight: 700; letter-spacing: 0.05em; margin: 0 0 22px 0; text-transform: uppercase; }
    .lpn-toc-list { font-size: 11pt; line-height: 1.15; color: #000000; }
    .lpn-toc-row { display: flex; align-items: baseline; gap: 6px; margin-bottom: 5px; }
    .lpn-toc-l1 { font-weight: 700; margin-top: 10px; }
    .lpn-toc-l2 { font-weight: 400; padding-left: 26px; }
    .lpn-toc-label { display: inline-flex; align-items: baseline; gap: 4px; }
    .lpn-toc-code-l1 { display: inline-block; width: 24px; flex-shrink: 0; }
    .lpn-toc-code-l2 { display: inline-block; width: 20px; flex-shrink: 0; }
    .lpn-toc-dots { flex: 1; border-bottom: 1px dotted #000000; transform: translateY(-3px); margin: 0 4px; }
    .lpn-toc-spacer { flex: 1; }
    .lpn-toc-pg { width: 24px; text-align: right; font-weight: 400; flex-shrink: 0; }

    /* Halaman Isi Bagian I & II — Penomoran dimulai dari angka 1 (Arial 11pt, line-height 1.15) */
    .lpn-body-page {
      width: 100%;
      max-width: 820px;
      min-height: 263mm;
      margin: 0 auto;
      padding: 6px 8px 4px 8px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      page-break-after: always;
      break-after: page;
      color: #000000;
    }
    .lpn-body-content { font-size: 11pt; line-height: 1.15; }
    .lpn-sec-h1 { display: flex; font-size: 13pt; line-height: 1.15; font-weight: 700; margin-bottom: 10px; }
    .lpn-sec-h2 { display: flex; font-size: 11pt; line-height: 1.15; font-weight: 700; margin-bottom: 6px; }
    .lpn-sec-code { display: inline-block; width: 26px; flex-shrink: 0; }
    .lpn-sub-block { margin-bottom: 12px; }
    .lpn-sub-indent { padding-left: 26px; }
    .lpn-nested-indent { padding-left: 20px; }
    .lpn-sub-label { font-size: 11pt; line-height: 1.15; font-weight: 700; margin: 10px 0 4px 0; }
    .lpn-para { margin: 0 0 6px 0; text-align: justify; line-height: 1.15; }
    .lpn-first-indent { text-indent: 28px; }
    .lpn-last-page { page-break-after: auto; break-after: auto; }
    .lpn-list-row { display: flex; gap: 4px; margin-bottom: 4px; text-align: justify; line-height: 1.15; }
    .lpn-list-idx { display: inline-block; width: 20px; flex-shrink: 0; }
    .lpn-num-row .lpn-list-idx { width: 22px; }
    .lpn-list-txt { flex: 1; }
    .lpn-kv-table { width: 100%; border-collapse: collapse; font-size: 11pt; line-height: 1.15; }
    .lpn-kv-table td { vertical-align: top; padding: 3px 2px; line-height: 1.15; }
    .lpn-kv-lbl { width: 185px; }
    .lpn-kv-col { width: 14px; text-align: center; }
    .lpn-kv-val { }
    .lpn-kv-gap { padding-bottom: 10px !important; }
    .lpn-kv-gap-sm { padding-bottom: 8px !important; }
    .lpn-kv-subhead { padding-top: 4px !important; padding-bottom: 2px !important; }
    .lpn-grid-tbl { width: 100%; border-collapse: collapse; font-size: 11pt; line-height: 1.15; margin-bottom: 8px; }
    .lpn-grid-tbl-compact { font-size: 9pt; }
    .lpn-grid-tbl th, .lpn-grid-tbl td { border: 1px solid #000000; padding: 4px 7px; vertical-align: top; line-height: 1.15; }
    .lpn-grid-lbl { font-weight: 700; background: #f3f4f6 !important; }
    .lpn-grid-val { text-align: justify; }
    .lpn-grid-head th { background: #d9d9d9 !important; font-weight: 700; }
    .lpn-grid-sec td { background: #f3f4f6 !important; font-weight: 700; }
    .lpn-grid-bold td { font-weight: 700; background: #f9fafb !important; }
    .lpn-grid-bold-cell { font-weight: 700; background: #f9fafb !important; }
    .lpn-grid-tbl tr { break-inside: avoid; page-break-inside: avoid; }
    .lpn-swot-list { margin: 0; padding-left: 16px; list-style-type: disc; text-align: justify; line-height: 1.15; }
    .lpn-swot-list li { margin-bottom: 3px; }
    .lpn-swot-list li:last-child { margin-bottom: 0; }
    .lpn-ahu-wrap { margin: 8px 0 8px 0; break-inside: avoid; page-break-inside: avoid; }
    .lpn-ahu-title { text-align: center; font-family: Arial, Helvetica, sans-serif; font-size: 9pt; font-weight: 700; line-height: 1.15; margin-bottom: 5px; color: #000000; }
    .lpn-ahu-tbl { width: 100%; border-collapse: collapse; table-layout: fixed; font-family: Arial, Helvetica, sans-serif; font-size: 6.5pt; line-height: 1.15; color: #000000; }
    .lpn-ahu-tbl th, .lpn-ahu-tbl td { border: 1px solid #000000; padding: 2.5px 3px; vertical-align: middle; word-break: break-word; overflow-wrap: break-word; }
    .lpn-ahu-tbl th { font-weight: 400; text-align: center; background: #ffffff; }
    .lpn-ahu-c { text-align: center; }
    .lpn-ahu-l { text-align: left; }
    .lpn-ahu-r { text-align: right; font-variant-numeric: tabular-nums; }
    .lpn-ahu-npwp { word-break: break-all; }
    .lpn-ahu-highlight-menyerahkan td { background: #fee2e2 !important; color: #000000 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    .lpn-ahu-highlight-menerima td { background: #dcfce7 !important; color: #000000 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    .lpn-ahu-highlight td { background: #fef3c7 !important; color: #000000 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    .lpn-ahu-total td { font-weight: 700; }
    .lpn-justify { text-align: justify; }
    .lpn-kesimpulan-box { text-align: center; margin-top: 16px; padding: 6px 12px; line-height: 1.15; }
    .lpn-kesimpulan-title { font-weight: 700; font-size: 11pt; margin-bottom: 3px; }
    .lpn-kesimpulan-sub { font-size: 11pt; margin-bottom: 8px; }
    .lpn-kesimpulan-val { font-weight: 700; font-size: 13pt; margin-bottom: 4px; }
    .lpn-kesimpulan-terbilang { font-size: 11pt; }
    .lpn-page-footer { text-align: center; font-size: 9pt; line-height: 1.15; color: #000000; padding-top: 10px; }

    /* Blok tanda tangan Tim Penilai & Pejabat Mengetahui (Halaman 12) */
    .sig-wrap { width: 100%; margin-top: 12px; break-inside: avoid; page-break-inside: avoid; }
    .sig-grid { width: 100%; border-collapse: collapse; table-layout: fixed; }
    .sig-col { width: 33.33%; vertical-align: top; text-align: left; padding: 6px 8px 4px 0; font-size: 11pt; line-height: 1.15; color: #000000; }
    .sig-col:last-child { padding-right: 0; }
    .sig-date { min-height: 18px; line-height: 1.15; }
    .sig-role { line-height: 1.15; padding-bottom: 6px; }
    .sig-space { min-height: 90px; height: 90px; }
    .sig-tte { font-size: 9pt; color: #888888; line-height: 1.15; margin-bottom: 3px; }
    .sig-name { font-weight: 700; line-height: 1.15; }
    .sig-nip { font-size: 9pt; color: #334155; line-height: 1.15; margin-top: 2px; }
  </style>
</head>
<body>
${coverHtml}
${tocHtml}
${pendahuluanPagesHtml}
${bagianIIPagesHtml}
${bagianIIIPagesHtml}
${bagianIVPagesHtml}
</body>
</html>`;
}

/**
 * Word (.docx) Exporter for Laporan Penilaian (Bab I–VI) with uniform TTE closing signature block.
 */
export async function exportReportAsDocx(
  project: ValuationProject,
  session: SessionMetadata,
  snapshot?: ComputedPipelineSnapshot
): Promise<Blob> {
  void session;
  const admin = resolveReportSignerAdmin(project);
  const frontMatter = buildLpnFrontMatterModel(project, snapshot);
  const pend = frontMatter.pendahuluan;
  const rn = pend.ringkasanNilai;
  const b2 = frontMatter.bagianII;
  const obj = b2.informasiObjekPenilaian;
  const b3 = frontMatter.bagianIII;
  const b4 = frontMatter.bagianIV;
  const resolvedAdminForDocxSig = {
    ...admin,
    pejabatMengetahuiJabatan: b4.pengesahan.mengetahuiJabatan,
  };

  const REPORT_FONT = 'Arial';
  // Standar Tipografi Dokumen: Arial 11pt (22 half-points), line spacing 1,15 (276 twips).
  // Ukuran non-isi utama menggunakan angka ganjil: 9pt (18), 13pt (26), 15pt (30), 21pt (42).
  const LINE_115 = 276;
  const SIZE_9PT = 18;
  const SIZE_11PT = 22;
  const SIZE_13PT = 26;
  const SIZE_15PT = 30;
  const SIZE_21PT = 42;

  const cover = buildLpnCoverModel(project);
  const noBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' } as const;
  const doubleBorder = { style: BorderStyle.DOUBLE, size: 12, color: '000000' } as const;
  const thinBlackBorder = { style: BorderStyle.SINGLE, size: 6, color: '000000' } as const;

  const makeBlackBarTable = (
    text: string | null,
    opts: { heightTwips?: number; fontSize?: number; padV?: number }
  ): Table =>
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: {
        top: noBorder,
        bottom: noBorder,
        left: noBorder,
        right: noBorder,
        insideHorizontal: noBorder,
        insideVertical: noBorder,
      },
      rows: [
        new TableRow({
          height: opts.heightTwips
            ? { value: opts.heightTwips, rule: HeightRule.EXACT }
            : undefined,
          children: [
            new TableCell({
              width: { size: 100, type: WidthType.PERCENTAGE },
              shading: { type: ShadingType.CLEAR, color: 'auto', fill: '000000' },
              verticalAlign: VerticalAlign.CENTER,
              margins: {
                top: opts.padV ?? 40,
                bottom: opts.padV ?? 40,
                left: 140,
                right: 140,
              },
              borders: {
                top: noBorder,
                bottom: noBorder,
                left: noBorder,
                right: noBorder,
              },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 0 },
                  children: text
                    ? [
                        new TextRun({
                          text,
                          bold: true,
                          font: REPORT_FONT,
                          size: opts.fontSize ?? 32,
                          color: 'FFFFFF',
                        }),
                      ]
                    : [new TextRun({ text: ' ', font: REPORT_FONT, size: 8, color: '000000' })],
                }),
              ],
            }),
          ],
        }),
      ],
    });

  const makeBarGap = () =>
    new Paragraph({
      spacing: { before: 0, after: 90, line: 80 },
      children: [new TextRun({ text: '', size: 4 })],
    });

  const makeCoverInfoRow = (
    label: string,
    value: string,
    opts?: { topDivider?: boolean; padTop?: number; padBottom?: number }
  ): TableRow => {
    const topEdge = opts?.topDivider ? thinBlackBorder : noBorder;
    const cellMargins = {
      top: opts?.padTop ?? 90,
      bottom: opts?.padBottom ?? 90,
      left: 160,
      right: 120,
    };
    const cellBorders = {
      top: topEdge,
      bottom: noBorder,
      left: noBorder,
      right: noBorder,
    };
    return new TableRow({
      children: [
        new TableCell({
          width: { size: 34, type: WidthType.PERCENTAGE },
          margins: cellMargins,
          borders: cellBorders,
          children: [
            new Paragraph({
              spacing: { before: 0, after: 0 },
              children: [
                new TextRun({ text: label, bold: true, font: REPORT_FONT, size: 22, color: '000000' }),
              ],
            }),
          ],
        }),
        new TableCell({
          width: { size: 4, type: WidthType.PERCENTAGE },
          margins: { top: cellMargins.top, bottom: cellMargins.bottom, left: 40, right: 40 },
          borders: cellBorders,
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 0, after: 0 },
              children: [
                new TextRun({ text: ':', bold: true, font: REPORT_FONT, size: 22, color: '000000' }),
              ],
            }),
          ],
        }),
        new TableCell({
          width: { size: 62, type: WidthType.PERCENTAGE },
          margins: { top: cellMargins.top, bottom: cellMargins.bottom, left: 80, right: 160 },
          borders: cellBorders,
          children: [
            new Paragraph({
              spacing: { before: 0, after: 0 },
              children: [
                new TextRun({ text: value, bold: true, font: REPORT_FONT, size: 22, color: '000000' }),
              ],
            }),
          ],
        }),
      ],
    });
  };

  const coverIdentityTable = new Table({
    width: { size: 86, type: WidthType.PERCENTAGE },
    alignment: AlignmentType.CENTER,
    layout: TableLayoutType.FIXED,
    borders: {
      top: doubleBorder,
      bottom: doubleBorder,
      left: doubleBorder,
      right: doubleBorder,
      insideHorizontal: noBorder,
      insideVertical: noBorder,
    },
    rows: [
      makeCoverInfoRow('Tanggal Laporan', cover.tanggalLaporan, { padTop: 140 }),
      makeCoverInfoRow('Nama Wajib Pajak', cover.namaWajibPajak),
      makeCoverInfoRow('NPWP', cover.npwpWajibPajak),
      makeCoverInfoRow('Objek Penilaian', cover.objekPenilaian, { padBottom: 150 }),
      makeCoverInfoRow('Tanggal Penilaian', cover.tanggalPenilaian, {
        topDivider: true,
        padTop: 150,
      }),
      makeCoverInfoRow('Untuk Tahun Pajak', cover.untukTahunPajak, { padBottom: 140 }),
    ],
  });

  const coverSectionChildren: (Paragraph | Table)[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 320, after: 620 },
      children: [
        new ImageRun({
          data: getKemenkeuColorLogoBytes(),
          type: 'png',
          transformation: { width: 150, height: 143 },
        }),
      ],
    }),
    makeBlackBarTable(null, { heightTwips: 250, padV: 0 }),
    makeBarGap(),
    makeBlackBarTable(cover.judulLaporan, { fontSize: SIZE_21PT, padV: 110 }),
    makeBarGap(),
    makeBlackBarTable(cover.nomorLaporanLine, { fontSize: SIZE_13PT, padV: 90 }),
    makeBarGap(),
    makeBlackBarTable(null, { heightTwips: 160, padV: 0 }),
    new Paragraph({
      spacing: { before: 560, after: 0 },
      children: [new TextRun({ text: '' })],
    }),
    coverIdentityTable,
    new Paragraph({
      spacing: { before: 960, after: 0 },
      children: [new TextRun({ text: '' })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 50, line: LINE_115 },
      children: [
        new TextRun({
          text: 'KEMENTERIAN KEUANGAN REPUBLIK INDONESIA',
          bold: true,
          font: REPORT_FONT,
          size: SIZE_15PT,
          color: '000000',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 50, line: LINE_115 },
      children: [
        new TextRun({
          text: 'DIREKTORAT JENDERAL PAJAK',
          bold: true,
          font: REPORT_FONT,
          size: SIZE_15PT,
          color: '000000',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 50, line: LINE_115 },
      children: [
        new TextRun({
          text: cover.kanwilDjpUpper,
          bold: true,
          font: REPORT_FONT,
          size: SIZE_15PT,
          color: '000000',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 50, line: LINE_115 },
      children: [
        new TextRun({
          text: cover.unitKerjaUpper,
          bold: true,
          font: REPORT_FONT,
          size: SIZE_15PT,
          color: '000000',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 20, after: 0, line: LINE_115 },
      children: [
        new TextRun({
          text: `TAHUN ${cover.tahunLaporan}`,
          bold: true,
          font: REPORT_FONT,
          size: SIZE_15PT,
          color: '000000',
        }),
      ],
    }),
  ];

  // Section 2: Halaman Daftar Isi (tanpa nomor halaman)
  const tocSectionChildren: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 120, after: 280, line: LINE_115 },
      children: [
        new TextRun({
          text: 'DAFTAR ISI',
          bold: true,
          font: REPORT_FONT,
          size: SIZE_13PT,
          color: '000000',
        }),
      ],
    }),
    ...frontMatter.tocEntries.map((entry) => {
      const isL1 = entry.level === 1;
      const prefix = entry.code ? `${entry.code} ` : '';
      return new Paragraph({
        spacing: { before: isL1 ? 140 : 40, after: 40, line: LINE_115 },
        indent: isL1 ? undefined : { left: 420 },
        tabStops:
          entry.page !== null
            ? [
                {
                  type: TabStopType.RIGHT,
                  position: TabStopPosition.MAX,
                  leader: LeaderType.DOT,
                },
              ]
            : undefined,
        children: [
          new TextRun({
            text: `${prefix}${entry.title}`,
            bold: isL1,
            font: REPORT_FONT,
            size: SIZE_11PT,
            color: '000000',
          }),
          ...(entry.page !== null
            ? [
                new TextRun({
                  text: `\t${entry.page}`,
                  bold: false,
                  font: REPORT_FONT,
                  size: SIZE_11PT,
                  color: '000000',
                }),
              ]
            : []),
        ],
      });
    }),
  ];

  // Section 3 Prefix: Bagian I. PENDAHULUAN (Hal. 1–4) & Bagian II (Hal. 5–6)
  // Standar Tipografi: Arial 11pt (22), line spacing 1,15 (276 twips)
  const makeHangingPara = (
    idxText: string,
    bodyText: string,
    opts?: {
      leftTwips?: number;
      hangingTwips?: number;
      size?: number;
      spaceBefore?: number;
      spaceAfter?: number;
      bold?: boolean;
      pageBreakBefore?: boolean;
    }
  ) =>
    new Paragraph({
      alignment: opts?.bold ? AlignmentType.LEFT : AlignmentType.JUSTIFIED,
      pageBreakBefore: opts?.pageBreakBefore,
      spacing: { before: opts?.spaceBefore ?? 0, after: opts?.spaceAfter ?? 70, line: LINE_115 },
      indent: {
        left: opts?.leftTwips ?? 680,
        hanging: opts?.hangingTwips ?? 320,
      },
      children: [
        new TextRun({
          text: `${idxText}\t${bodyText}`,
          bold: opts?.bold ?? false,
          font: REPORT_FONT,
          size: opts?.size ?? SIZE_11PT,
          color: '000000',
        }),
      ],
    });

  const makeRingkasanRow = (
    label: string,
    value: string,
    opts?: { padBottom?: number; justify?: boolean }
  ): TableRow =>
    new TableRow({
      children: [
        new TableCell({
          width: { size: 32, type: WidthType.PERCENTAGE },
          margins: { top: 35, bottom: opts?.padBottom ?? 35, left: 0, right: 60 },
          borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder },
          children: [
            new Paragraph({
              spacing: { before: 0, after: 0, line: LINE_115 },
              children: [new TextRun({ text: label, font: REPORT_FONT, size: SIZE_11PT, color: '000000' })],
            }),
          ],
        }),
        new TableCell({
          width: { size: 3, type: WidthType.PERCENTAGE },
          margins: { top: 35, bottom: opts?.padBottom ?? 35, left: 20, right: 20 },
          borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder },
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 0, after: 0, line: LINE_115 },
              children: [new TextRun({ text: ':', font: REPORT_FONT, size: SIZE_11PT, color: '000000' })],
            }),
          ],
        }),
        new TableCell({
          width: { size: 65, type: WidthType.PERCENTAGE },
          margins: { top: 35, bottom: opts?.padBottom ?? 35, left: 40, right: 0 },
          borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder },
          children: [
            new Paragraph({
              alignment: opts?.justify ? AlignmentType.JUSTIFIED : AlignmentType.LEFT,
              spacing: { before: 0, after: 0, line: LINE_115 },
              children: [new TextRun({ text: value, font: REPORT_FONT, size: SIZE_11PT, color: '000000' })],
            }),
          ],
        }),
      ],
    });

  const ringkasanTable = new Table({
    width: { size: 96, type: WidthType.PERCENTAGE },
    alignment: AlignmentType.RIGHT,
    layout: TableLayoutType.FIXED,
    borders: {
      top: noBorder,
      bottom: noBorder,
      left: noBorder,
      right: noBorder,
      insideHorizontal: noBorder,
      insideVertical: noBorder,
    },
    rows: [
      makeRingkasanRow('Objek Penilaian', rn.objekPenilaian),
      makeRingkasanRow('Lokasi Objek Penilaian', rn.lokasiObjekPenilaian, { padBottom: 140 }),
      new TableRow({
        children: [
          new TableCell({
            columnSpan: 3,
            width: { size: 100, type: WidthType.PERCENTAGE },
            margins: { top: 40, bottom: 20, left: 0, right: 0 },
            borders: { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder },
            children: [
              new Paragraph({
                spacing: { before: 0, after: 0, line: LINE_115 },
                children: [
                  new TextRun({
                    text: 'Atas Nama Wajib Pajak,',
                    font: REPORT_FONT,
                    size: SIZE_11PT,
                    color: '000000',
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      makeRingkasanRow('NPWP', rn.wpNpwp),
      makeRingkasanRow('Nama', rn.wpNama),
      makeRingkasanRow('Alamat', rn.wpAlamat, { padBottom: 140 }),
      makeRingkasanRow('Gambaran Umum', rn.gambaranUmum, { padBottom: 100, justify: true }),
      makeRingkasanRow('Tanggal Penilaian', rn.tanggalPenilaian),
    ],
  });

  const makeBoxedProfileTableDocx = (
    rows: Array<{ label: string; value: string }>,
    labelPct = 36
  ): Table =>
    new Table({
      width: { size: 96, type: WidthType.PERCENTAGE },
      alignment: AlignmentType.RIGHT,
      layout: TableLayoutType.FIXED,
      rows: rows.map(
        (r) =>
          new TableRow({
            children: [
              new TableCell({
                width: { size: labelPct, type: WidthType.PERCENTAGE },
                shading: { type: ShadingType.CLEAR, fill: 'F3F4F6' },
                borders: {
                  top: thinBlackBorder,
                  bottom: thinBlackBorder,
                  left: thinBlackBorder,
                  right: thinBlackBorder,
                },
                margins: { top: 55, bottom: 55, left: 90, right: 90 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 0, line: LINE_115 },
                    children: [
                      new TextRun({
                        text: r.label,
                        bold: true,
                        font: REPORT_FONT,
                        size: SIZE_11PT,
                        color: '000000',
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 100 - labelPct, type: WidthType.PERCENTAGE },
                borders: {
                  top: thinBlackBorder,
                  bottom: thinBlackBorder,
                  left: thinBlackBorder,
                  right: thinBlackBorder,
                },
                margins: { top: 55, bottom: 55, left: 90, right: 90 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.JUSTIFIED,
                    spacing: { before: 0, after: 0, line: LINE_115 },
                    children: [
                      new TextRun({
                        text: r.value,
                        font: REPORT_FONT,
                        size: SIZE_11PT,
                        color: '000000',
                      }),
                    ],
                  }),
                ],
              }),
            ],
          })
      ),
    });

  const makeAhuTableDocx = (ahuTable: LpnAhuTableModel | null): Array<Paragraph | Table> => {
    if (!ahuTable) return [];
    const SIZE_AHU_TITLE = 18; // 9pt Arial
    const SIZE_AHU_CELL = 13; // 6.5pt Arial agar 12 kolom muat presisi pada A4 portrait
    const ahuBorders = {
      top: thinBlackBorder,
      bottom: thinBlackBorder,
      left: thinBlackBorder,
      right: thinBlackBorder,
    };
    const ahuCellMargins = { top: 32, bottom: 32, left: 36, right: 36 };
    // Proporsi 12 kolom (total = 9100 twips, setara ~96% lebar halaman A4 portrait)
    const colWidths = [273, 1092, 1183, 1001, 637, 728, 1001, 410, 637, 728, 1001, 409];

    const makeAhuCell = (
      text: string,
      opts: {
        widthDxa: number;
        align?: (typeof AlignmentType)[keyof typeof AlignmentType];
        bold?: boolean;
        fill?: string;
        rowSpan?: number;
        columnSpan?: number;
      }
    ): TableCell =>
      new TableCell({
        width: { size: opts.widthDxa, type: WidthType.DXA },
        verticalAlign: VerticalAlign.CENTER,
        rowSpan: opts.rowSpan,
        columnSpan: opts.columnSpan,
        shading: opts.fill ? { type: ShadingType.CLEAR, fill: opts.fill } : undefined,
        borders: ahuBorders,
        margins: ahuCellMargins,
        children: [
          new Paragraph({
            alignment: opts.align ?? AlignmentType.LEFT,
            spacing: { before: 0, after: 0, line: LINE_115 },
            children: [
              new TextRun({
                text,
                bold: Boolean(opts.bold),
                font: REPORT_FONT,
                size: SIZE_AHU_CELL,
                color: '000000',
              }),
            ],
          }),
        ],
      });

    const akta1Width = colWidths[4] + colWidths[5] + colWidths[6] + colWidths[7];
    const akta2Width = colWidths[8] + colWidths[9] + colWidths[10] + colWidths[11];
    const totalLabelWidth = colWidths[0] + colWidths[1] + colWidths[2] + colWidths[3];

    const headerRow1 = new TableRow({
      tableHeader: true,
      children: [
        makeAhuCell('No', { widthDxa: colWidths[0], align: AlignmentType.CENTER, rowSpan: 3 }),
        makeAhuCell('Nama Pemegang Saham', {
          widthDxa: colWidths[1],
          align: AlignmentType.CENTER,
          rowSpan: 3,
        }),
        makeAhuCell('Alamat', { widthDxa: colWidths[2], align: AlignmentType.CENTER, rowSpan: 3 }),
        makeAhuCell('NPWP', { widthDxa: colWidths[3], align: AlignmentType.CENTER, rowSpan: 3 }),
        makeAhuCell(ahuTable.akta1GroupTitle, {
          widthDxa: akta1Width,
          align: AlignmentType.CENTER,
          columnSpan: 4,
        }),
        makeAhuCell(ahuTable.akta2GroupTitle, {
          widthDxa: akta2Width,
          align: AlignmentType.CENTER,
          columnSpan: 4,
        }),
      ],
    });

    const headerRow2 = new TableRow({
      tableHeader: true,
      children: [
        makeAhuCell(ahuTable.akta1DateDisplay, {
          widthDxa: akta1Width,
          align: AlignmentType.CENTER,
          columnSpan: 4,
        }),
        makeAhuCell(ahuTable.akta2DateDisplay, {
          widthDxa: akta2Width,
          align: AlignmentType.CENTER,
          columnSpan: 4,
        }),
      ],
    });

    const headerRow3 = new TableRow({
      tableHeader: true,
      children: [
        makeAhuCell('Jabatan', { widthDxa: colWidths[4], align: AlignmentType.CENTER }),
        makeAhuCell('Jml Saham (Lembar)', { widthDxa: colWidths[5], align: AlignmentType.CENTER }),
        makeAhuCell('Modal Disetor (Rp)', { widthDxa: colWidths[6], align: AlignmentType.CENTER }),
        makeAhuCell('%', { widthDxa: colWidths[7], align: AlignmentType.CENTER }),
        makeAhuCell('Jabatan', { widthDxa: colWidths[8], align: AlignmentType.CENTER }),
        makeAhuCell('Jml Saham (Lembar)', { widthDxa: colWidths[9], align: AlignmentType.CENTER }),
        makeAhuCell('Modal Disetor (Rp)', { widthDxa: colWidths[10], align: AlignmentType.CENTER }),
        makeAhuCell('%', { widthDxa: colWidths[11], align: AlignmentType.CENTER }),
      ],
    });

    const bodyRows = ahuTable.rows.map((r) => {
      const fill =
        r.highlightRole === 'menyerahkan'
          ? 'FEE2E2'
          : r.highlightRole === 'menerima'
            ? 'DCFCE7'
            : r.isHighlighted
              ? 'FEF3C7'
              : undefined;
      return new TableRow({
        cantSplit: true,
        children: [
          makeAhuCell(String(r.no), { widthDxa: colWidths[0], align: AlignmentType.CENTER, fill }),
          makeAhuCell(r.nama, { widthDxa: colWidths[1], align: AlignmentType.LEFT, fill }),
          makeAhuCell(r.alamat, { widthDxa: colWidths[2], align: AlignmentType.LEFT, fill }),
          makeAhuCell(r.npwp, { widthDxa: colWidths[3], align: AlignmentType.CENTER, fill }),
          makeAhuCell(r.jabatan1, { widthDxa: colWidths[4], align: AlignmentType.LEFT, fill }),
          makeAhuCell(r.saham1, { widthDxa: colWidths[5], align: AlignmentType.RIGHT, fill }),
          makeAhuCell(r.modal1, { widthDxa: colWidths[6], align: AlignmentType.RIGHT, fill }),
          makeAhuCell(r.persen1, { widthDxa: colWidths[7], align: AlignmentType.RIGHT, fill }),
          makeAhuCell(r.jabatan2, { widthDxa: colWidths[8], align: AlignmentType.LEFT, fill }),
          makeAhuCell(r.saham2, { widthDxa: colWidths[9], align: AlignmentType.RIGHT, fill }),
          makeAhuCell(r.modal2, { widthDxa: colWidths[10], align: AlignmentType.RIGHT, fill }),
          makeAhuCell(r.persen2, { widthDxa: colWidths[11], align: AlignmentType.RIGHT, fill }),
        ],
      });
    });

    const totalRow = new TableRow({
      cantSplit: true,
      children: [
        makeAhuCell('Total', {
          widthDxa: totalLabelWidth,
          align: AlignmentType.CENTER,
          bold: true,
          columnSpan: 4,
        }),
        makeAhuCell('', { widthDxa: colWidths[4], bold: true }),
        makeAhuCell(ahuTable.totalSaham1, {
          widthDxa: colWidths[5],
          align: AlignmentType.RIGHT,
          bold: true,
        }),
        makeAhuCell(ahuTable.totalModal1, {
          widthDxa: colWidths[6],
          align: AlignmentType.RIGHT,
          bold: true,
        }),
        makeAhuCell(ahuTable.totalPersen1, {
          widthDxa: colWidths[7],
          align: AlignmentType.RIGHT,
          bold: true,
        }),
        makeAhuCell('', { widthDxa: colWidths[8], bold: true }),
        makeAhuCell(ahuTable.totalSaham2, {
          widthDxa: colWidths[9],
          align: AlignmentType.RIGHT,
          bold: true,
        }),
        makeAhuCell(ahuTable.totalModal2, {
          widthDxa: colWidths[10],
          align: AlignmentType.RIGHT,
          bold: true,
        }),
        makeAhuCell(ahuTable.totalPersen2, {
          widthDxa: colWidths[11],
          align: AlignmentType.RIGHT,
          bold: true,
        }),
      ],
    });

    return [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        indent: { left: 360 },
        spacing: { before: 120, after: 60, line: LINE_115 },
        children: [
          new TextRun({
            text: ahuTable.title,
            bold: true,
            font: REPORT_FONT,
            size: SIZE_AHU_TITLE,
            color: '000000',
          }),
        ],
      }),
      new Table({
        width: { size: 96, type: WidthType.PERCENTAGE },
        alignment: AlignmentType.RIGHT,
        layout: TableLayoutType.FIXED,
        columnWidths: colWidths,
        rows: [headerRow1, headerRow2, headerRow3, ...bodyRows, totalRow],
      }),
    ];
  };

  const financialSummaryTableDocx: Table | null =
    obj.financialYears.length > 0
      ? new Table({
          width: { size: 96, type: WidthType.PERCENTAGE },
          alignment: AlignmentType.RIGHT,
          layout: TableLayoutType.FIXED,
          rows: [
            new TableRow({
              tableHeader: true,
              children: [
                new TableCell({
                  width: { size: 40, type: WidthType.PERCENTAGE },
                  shading: { type: ShadingType.CLEAR, fill: 'D9D9D9' },
                  borders: {
                    top: thinBlackBorder,
                    bottom: thinBlackBorder,
                    left: thinBlackBorder,
                    right: thinBlackBorder,
                  },
                  margins: { top: 55, bottom: 55, left: 90, right: 90 },
                  children: [
                    new Paragraph({
                      spacing: { before: 0, after: 0, line: LINE_115 },
                      children: [
                        new TextRun({
                          text: 'Pos Keuangan / Rasio Kunci',
                          bold: true,
                          font: REPORT_FONT,
                          size: SIZE_11PT,
                          color: '000000',
                        }),
                      ],
                    }),
                  ],
                }),
                ...obj.financialYears.map(
                  (yr) =>
                    new TableCell({
                      width: {
                        size: Math.floor(60 / obj.financialYears.length),
                        type: WidthType.PERCENTAGE,
                      },
                      shading: { type: ShadingType.CLEAR, fill: 'D9D9D9' },
                      borders: {
                        top: thinBlackBorder,
                        bottom: thinBlackBorder,
                        left: thinBlackBorder,
                        right: thinBlackBorder,
                      },
                      margins: { top: 55, bottom: 55, left: 80, right: 80 },
                      children: [
                        new Paragraph({
                          alignment: AlignmentType.RIGHT,
                          spacing: { before: 0, after: 0, line: LINE_115 },
                          children: [
                            new TextRun({
                              text: `Tahun ${yr}`,
                              bold: true,
                              font: REPORT_FONT,
                              size: SIZE_11PT,
                              color: '000000',
                            }),
                          ],
                        }),
                      ],
                    })
                ),
              ],
            }),
            ...obj.financialRows.map(
              (r) =>
                new TableRow({
                  children: [
                    new TableCell({
                      width: { size: 40, type: WidthType.PERCENTAGE },
                      shading: r.isBold ? { type: ShadingType.CLEAR, fill: 'F9FAFB' } : undefined,
                      borders: {
                        top: thinBlackBorder,
                        bottom: thinBlackBorder,
                        left: thinBlackBorder,
                        right: thinBlackBorder,
                      },
                      margins: { top: 45, bottom: 45, left: 90, right: 90 },
                      children: [
                        new Paragraph({
                          spacing: { before: 0, after: 0, line: LINE_115 },
                          children: [
                            new TextRun({
                              text: r.label,
                              bold: Boolean(r.isBold),
                              font: REPORT_FONT,
                              size: SIZE_11PT,
                              color: '000000',
                            }),
                          ],
                        }),
                      ],
                    }),
                    ...r.values.map(
                      (val) =>
                        new TableCell({
                          width: {
                            size: Math.floor(60 / obj.financialYears.length),
                            type: WidthType.PERCENTAGE,
                          },
                          shading: r.isBold
                            ? { type: ShadingType.CLEAR, fill: 'F9FAFB' }
                            : undefined,
                          borders: {
                            top: thinBlackBorder,
                            bottom: thinBlackBorder,
                            left: thinBlackBorder,
                            right: thinBlackBorder,
                          },
                          margins: { top: 45, bottom: 45, left: 80, right: 80 },
                          children: [
                            new Paragraph({
                              alignment: AlignmentType.RIGHT,
                              spacing: { before: 0, after: 0, line: LINE_115 },
                              children: [
                                new TextRun({
                                  text: val,
                                  bold: Boolean(r.isBold),
                                  font: REPORT_FONT,
                                  size: SIZE_11PT,
                                  color: '000000',
                                }),
                              ],
                            }),
                          ],
                        })
                    ),
                  ],
                })
            ),
          ],
        })
      : null;

  const makeIndentedBodyParaDocx = (text: string, opts?: { bold?: boolean; spaceBefore?: number; spaceAfter?: number }) =>
    new Paragraph({
      alignment: opts?.bold ? AlignmentType.LEFT : AlignmentType.JUSTIFIED,
      indent: { left: 360 },
      spacing: { before: opts?.spaceBefore ?? 0, after: opts?.spaceAfter ?? 80, line: LINE_115 },
      children: [
        new TextRun({
          text,
          bold: Boolean(opts?.bold),
          font: REPORT_FONT,
          size: SIZE_11PT,
          color: '000000',
        }),
      ],
    });

  const sectorSummaryTableDocx: Table | null =
    b3.sektorIndustri.sectorSummaryRows.length > 0
      ? makeBoxedProfileTableDocx(b3.sektorIndustri.sectorSummaryRows, 42)
      : null;

  const fiveForcesTableDocx: Table | null =
    b3.sektorIndustri.fiveForcesRows.length > 0
      ? new Table({
          width: { size: 96, type: WidthType.PERCENTAGE },
          alignment: AlignmentType.RIGHT,
          layout: TableLayoutType.FIXED,
          rows: [
            new TableRow({
              tableHeader: true,
              cantSplit: true,
              children: [
                { text: 'Aspek Kekuatan Persaingan', width: 26, align: AlignmentType.LEFT },
                { text: 'Tingkat Tekanan', width: 18, align: AlignmentType.CENTER },
                { text: 'Faktor Utama dan Implikasi bagi Entitas', width: 56, align: AlignmentType.LEFT },
              ].map(
                (col) =>
                  new TableCell({
                    width: { size: col.width, type: WidthType.PERCENTAGE },
                    shading: { type: ShadingType.CLEAR, fill: 'D9D9D9' },
                    borders: {
                      top: thinBlackBorder,
                      bottom: thinBlackBorder,
                      left: thinBlackBorder,
                      right: thinBlackBorder,
                    },
                    margins: { top: 55, bottom: 55, left: 85, right: 85 },
                    children: [
                      new Paragraph({
                        alignment: col.align,
                        spacing: { before: 0, after: 0, line: LINE_115 },
                        children: [
                          new TextRun({
                            text: col.text,
                            bold: true,
                            font: REPORT_FONT,
                            size: SIZE_11PT,
                            color: '000000',
                          }),
                        ],
                      }),
                    ],
                  })
              ),
            }),
            ...b3.sektorIndustri.fiveForcesRows.map(
              (r) =>
                new TableRow({
                  cantSplit: true,
                  children: [
                    new TableCell({
                      width: { size: 26, type: WidthType.PERCENTAGE },
                      shading: { type: ShadingType.CLEAR, fill: 'F9FAFB' },
                      borders: {
                        top: thinBlackBorder,
                        bottom: thinBlackBorder,
                        left: thinBlackBorder,
                        right: thinBlackBorder,
                      },
                      margins: { top: 50, bottom: 50, left: 85, right: 85 },
                      children: [
                        new Paragraph({
                          alignment: AlignmentType.LEFT,
                          spacing: { before: 0, after: 0, line: LINE_115 },
                          children: [
                            new TextRun({
                              text: r.aspect,
                              bold: true,
                              font: REPORT_FONT,
                              size: SIZE_11PT,
                              color: '000000',
                            }),
                          ],
                        }),
                      ],
                    }),
                    new TableCell({
                      width: { size: 18, type: WidthType.PERCENTAGE },
                      borders: {
                        top: thinBlackBorder,
                        bottom: thinBlackBorder,
                        left: thinBlackBorder,
                        right: thinBlackBorder,
                      },
                      margins: { top: 50, bottom: 50, left: 70, right: 70 },
                      children: [
                        new Paragraph({
                          alignment: AlignmentType.CENTER,
                          spacing: { before: 0, after: 0, line: LINE_115 },
                          children: [
                            new TextRun({
                              text: r.intensity,
                              bold: true,
                              font: REPORT_FONT,
                              size: SIZE_11PT,
                              color: '000000',
                            }),
                          ],
                        }),
                      ],
                    }),
                    new TableCell({
                      width: { size: 56, type: WidthType.PERCENTAGE },
                      borders: {
                        top: thinBlackBorder,
                        bottom: thinBlackBorder,
                        left: thinBlackBorder,
                        right: thinBlackBorder,
                      },
                      margins: { top: 50, bottom: 50, left: 85, right: 85 },
                      children: [
                        new Paragraph({
                          alignment: AlignmentType.JUSTIFIED,
                          spacing: { before: 0, after: 0, line: LINE_115 },
                          children: [
                            new TextRun({
                              text: r.keyFactorsAndImplication,
                              font: REPORT_FONT,
                              size: SIZE_11PT,
                              color: '000000',
                            }),
                          ],
                        }),
                      ],
                    }),
                  ],
                })
            ),
          ],
        })
      : null;

  const makeSwotQuadrantCellDocx = (items: string[]): TableCell =>
    new TableCell({
      width: { size: 50, type: WidthType.PERCENTAGE },
      borders: {
        top: thinBlackBorder,
        bottom: thinBlackBorder,
        left: thinBlackBorder,
        right: thinBlackBorder,
      },
      margins: { top: 55, bottom: 55, left: 90, right: 90 },
      children: items.map(
        (pt, idx) =>
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            indent: { left: 220, hanging: 160 },
            spacing: {
              before: 0,
              after: idx === items.length - 1 ? 0 : 45,
              line: LINE_115,
            },
            children: [
              new TextRun({
                text: `• ${pt}`,
                font: REPORT_FONT,
                size: SIZE_11PT,
                color: '000000',
              }),
            ],
          })
      ),
    });

  const makeSwotHeaderRowDocx = (leftTitle: string, rightTitle: string): TableRow =>
    new TableRow({
      cantSplit: true,
      children: [leftTitle, rightTitle].map(
        (title) =>
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, fill: 'D9D9D9' },
            borders: {
              top: thinBlackBorder,
              bottom: thinBlackBorder,
              left: thinBlackBorder,
              right: thinBlackBorder,
            },
            margins: { top: 55, bottom: 55, left: 90, right: 90 },
            children: [
              new Paragraph({
                alignment: AlignmentType.LEFT,
                spacing: { before: 0, after: 0, line: LINE_115 },
                children: [
                  new TextRun({
                    text: title,
                    bold: true,
                    font: REPORT_FONT,
                    size: SIZE_11PT,
                    color: '000000',
                  }),
                ],
              }),
            ],
          })
      ),
    });

  const swotMatrixDocx: Table | null = b3.sektorIndustri.swotMatrix
    ? new Table({
        width: { size: 96, type: WidthType.PERCENTAGE },
        alignment: AlignmentType.RIGHT,
        layout: TableLayoutType.FIXED,
        rows: [
          makeSwotHeaderRowDocx('Kekuatan (Strengths)', 'Kelemahan (Weaknesses)'),
          new TableRow({
            cantSplit: true,
            children: [
              makeSwotQuadrantCellDocx(b3.sektorIndustri.swotMatrix.strengths),
              makeSwotQuadrantCellDocx(b3.sektorIndustri.swotMatrix.weaknesses),
            ],
          }),
          makeSwotHeaderRowDocx('Peluang (Opportunities)', 'Ancaman (Threats)'),
          new TableRow({
            cantSplit: true,
            children: [
              makeSwotQuadrantCellDocx(b3.sektorIndustri.swotMatrix.opportunities),
              makeSwotQuadrantCellDocx(b3.sektorIndustri.swotMatrix.threats),
            ],
          }),
        ],
      })
    : null;

  const macroTableDocx = new Table({
    width: { size: 96, type: WidthType.PERCENTAGE },
    alignment: AlignmentType.RIGHT,
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          { text: 'Indikator Ekonomi Makro', width: 46, align: AlignmentType.LEFT },
          { text: 'Nilai Basis T-1', width: 22, align: AlignmentType.RIGHT },
          { text: 'Sumber Data', width: 32, align: AlignmentType.LEFT },
        ].map(
          (col) =>
            new TableCell({
              width: { size: col.width, type: WidthType.PERCENTAGE },
              shading: { type: ShadingType.CLEAR, fill: 'D9D9D9' },
              borders: {
                top: thinBlackBorder,
                bottom: thinBlackBorder,
                left: thinBlackBorder,
                right: thinBlackBorder,
              },
              margins: { top: 55, bottom: 55, left: 85, right: 85 },
              children: [
                new Paragraph({
                  alignment: col.align,
                  spacing: { before: 0, after: 0, line: LINE_115 },
                  children: [
                    new TextRun({
                      text: col.text,
                      bold: true,
                      font: REPORT_FONT,
                      size: SIZE_11PT,
                      color: '000000',
                    }),
                  ],
                }),
              ],
            })
        ),
      }),
      ...b3.ekonomiMakro.indicatorRows.map(
        (r) =>
          new TableRow({
            children: [
              new TableCell({
                width: { size: 46, type: WidthType.PERCENTAGE },
                borders: {
                  top: thinBlackBorder,
                  bottom: thinBlackBorder,
                  left: thinBlackBorder,
                  right: thinBlackBorder,
                },
                margins: { top: 50, bottom: 50, left: 85, right: 85 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 0, line: LINE_115 },
                    children: [
                      new TextRun({
                        text: r.indicator,
                        font: REPORT_FONT,
                        size: SIZE_11PT,
                        color: '000000',
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 22, type: WidthType.PERCENTAGE },
                borders: {
                  top: thinBlackBorder,
                  bottom: thinBlackBorder,
                  left: thinBlackBorder,
                  right: thinBlackBorder,
                },
                margins: { top: 50, bottom: 50, left: 85, right: 85 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    spacing: { before: 0, after: 0, line: LINE_115 },
                    children: [
                      new TextRun({
                        text: r.value,
                        bold: true,
                        font: REPORT_FONT,
                        size: SIZE_11PT,
                        color: '000000',
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 32, type: WidthType.PERCENTAGE },
                borders: {
                  top: thinBlackBorder,
                  bottom: thinBlackBorder,
                  left: thinBlackBorder,
                  right: thinBlackBorder,
                },
                margins: { top: 50, bottom: 50, left: 85, right: 85 },
                children: [
                  new Paragraph({
                    spacing: { before: 0, after: 0, line: LINE_115 },
                    children: [
                      new TextRun({
                        text: r.source,
                        font: REPORT_FONT,
                        size: SIZE_11PT,
                        color: '000000',
                      }),
                    ],
                  }),
                ],
              }),
            ],
          })
      ),
    ],
  });

  const ratioDocxFontSize = b3.objekPenilaian.ratioYears.length > 3 ? SIZE_9PT : SIZE_11PT;
  const ratioLabelWidthPct = b3.objekPenilaian.ratioYears.length > 3 ? 44 : 48;
  const ratioValWidthPct =
    b3.objekPenilaian.ratioYears.length > 0
      ? Math.floor((100 - ratioLabelWidthPct) / b3.objekPenilaian.ratioYears.length)
      : 15;

  const ratioSummaryTableDocx: Table | null =
    b3.objekPenilaian.ratioYears.length > 0
      ? new Table({
          width: { size: 96, type: WidthType.PERCENTAGE },
          alignment: AlignmentType.RIGHT,
          layout: TableLayoutType.FIXED,
          rows: [
            new TableRow({
              tableHeader: true,
              children: [
                new TableCell({
                  width: { size: ratioLabelWidthPct, type: WidthType.PERCENTAGE },
                  shading: { type: ShadingType.CLEAR, fill: 'D9D9D9' },
                  borders: {
                    top: thinBlackBorder,
                    bottom: thinBlackBorder,
                    left: thinBlackBorder,
                    right: thinBlackBorder,
                  },
                  margins: { top: 45, bottom: 45, left: 80, right: 80 },
                  children: [
                    new Paragraph({
                      spacing: { before: 0, after: 0, line: LINE_115 },
                      children: [
                        new TextRun({
                          text: 'Indikator Rasio Keuangan',
                          bold: true,
                          font: REPORT_FONT,
                          size: ratioDocxFontSize,
                          color: '000000',
                        }),
                      ],
                    }),
                  ],
                }),
                ...b3.objekPenilaian.ratioYears.map(
                  (yr) =>
                    new TableCell({
                      width: { size: ratioValWidthPct, type: WidthType.PERCENTAGE },
                      shading: { type: ShadingType.CLEAR, fill: 'D9D9D9' },
                      borders: {
                        top: thinBlackBorder,
                        bottom: thinBlackBorder,
                        left: thinBlackBorder,
                        right: thinBlackBorder,
                      },
                      margins: { top: 45, bottom: 45, left: 70, right: 70 },
                      children: [
                        new Paragraph({
                          alignment: AlignmentType.RIGHT,
                          spacing: { before: 0, after: 0, line: LINE_115 },
                          children: [
                            new TextRun({
                              text: `${yr}`,
                              bold: true,
                              font: REPORT_FONT,
                              size: ratioDocxFontSize,
                              color: '000000',
                            }),
                          ],
                        }),
                      ],
                    })
                ),
              ],
            }),
            ...b3.objekPenilaian.ratioRows.map((r) =>
              r.isSectionHeader
                ? new TableRow({
                    children: [
                      new TableCell({
                        columnSpan: b3.objekPenilaian.ratioYears.length + 1,
                        shading: { type: ShadingType.CLEAR, fill: 'F3F4F6' },
                        borders: {
                          top: thinBlackBorder,
                          bottom: thinBlackBorder,
                          left: thinBlackBorder,
                          right: thinBlackBorder,
                        },
                        margins: { top: 40, bottom: 40, left: 80, right: 80 },
                        children: [
                          new Paragraph({
                            spacing: { before: 0, after: 0, line: LINE_115 },
                            children: [
                              new TextRun({
                                text: r.label,
                                bold: true,
                                font: REPORT_FONT,
                                size: ratioDocxFontSize,
                                color: '000000',
                              }),
                            ],
                          }),
                        ],
                      }),
                    ],
                  })
                : new TableRow({
                    children: [
                      new TableCell({
                        width: { size: ratioLabelWidthPct, type: WidthType.PERCENTAGE },
                        shading: r.isBold
                          ? { type: ShadingType.CLEAR, fill: 'F9FAFB' }
                          : undefined,
                        borders: {
                          top: thinBlackBorder,
                          bottom: thinBlackBorder,
                          left: thinBlackBorder,
                          right: thinBlackBorder,
                        },
                        margins: { top: 38, bottom: 38, left: 80, right: 80 },
                        children: [
                          new Paragraph({
                            spacing: { before: 0, after: 0, line: LINE_115 },
                            children: [
                              new TextRun({
                                text: r.label,
                                bold: Boolean(r.isBold),
                                font: REPORT_FONT,
                                size: ratioDocxFontSize,
                                color: '000000',
                              }),
                            ],
                          }),
                        ],
                      }),
                      ...r.values.map(
                        (val) =>
                          new TableCell({
                            width: { size: ratioValWidthPct, type: WidthType.PERCENTAGE },
                            shading: r.isBold
                              ? { type: ShadingType.CLEAR, fill: 'F9FAFB' }
                              : undefined,
                            borders: {
                              top: thinBlackBorder,
                              bottom: thinBlackBorder,
                              left: thinBlackBorder,
                              right: thinBlackBorder,
                            },
                            margins: { top: 38, bottom: 38, left: 70, right: 70 },
                            children: [
                              new Paragraph({
                                alignment: AlignmentType.RIGHT,
                                spacing: { before: 0, after: 0, line: LINE_115 },
                                children: [
                                  new TextRun({
                                    text: val,
                                    bold: Boolean(r.isBold),
                                    font: REPORT_FONT,
                                    size: ratioDocxFontSize,
                                    color: '000000',
                                  }),
                                ],
                              }),
                            ],
                          })
                      ),
                    ],
                  })
            ),
          ],
        })
      : null;

  const pendahuluanDocxChildren: (Paragraph | Table)[] = [
    // Halaman 1: I. PENDAHULUAN — A & B
    makeHangingPara('I.', 'PENDAHULUAN', {
      leftTwips: 360,
      hangingTwips: 360,
      size: SIZE_13PT,
      bold: true,
      spaceAfter: 120,
    }),
    makeHangingPara('A.', 'Sertifikasi Nilai', {
      leftTwips: 360,
      hangingTwips: 360,
      size: SIZE_11PT,
      bold: true,
      spaceAfter: 60,
    }),
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      indent: { left: 360 },
      spacing: { before: 0, after: 60, line: LINE_115 },
      children: [
        new TextRun({ text: pend.sertifikasiLead, font: REPORT_FONT, size: SIZE_11PT, color: '000000' }),
      ],
    }),
    ...pend.sertifikasiItems.map((it) => makeHangingPara(it.letter, it.text)),

    makeHangingPara('B.', 'Ringkasan Nilai', {
      leftTwips: 360,
      hangingTwips: 360,
      size: SIZE_11PT,
      bold: true,
      spaceBefore: 100,
      spaceAfter: 80,
    }),
    ringkasanTable,
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 220, after: 40, line: LINE_115 },
      children: [
        new TextRun({
          text: rn.kesimpulanJudul,
          bold: true,
          font: REPORT_FONT,
          size: SIZE_11PT,
          color: '000000',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 90, line: LINE_115 },
      children: [
        new TextRun({
          text: rn.kesimpulanSubjudul,
          font: REPORT_FONT,
          size: SIZE_11PT,
          color: '000000',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 40, after: 40, line: LINE_115 },
      children: [
        new TextRun({
          text: rn.kesimpulanNilaiFormatted,
          bold: true,
          font: REPORT_FONT,
          size: SIZE_13PT,
          color: '000000',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 120, line: LINE_115 },
      children: [
        new TextRun({
          text: rn.kesimpulanNilaiTerbilang,
          font: REPORT_FONT,
          size: SIZE_11PT,
          color: '000000',
        }),
      ],
    }),

    // Halaman 2: C. Pernyataan dan Syarat yang Membatasi
    makeHangingPara('C.', 'Pernyataan dan Syarat yang Membatasi', {
      leftTwips: 360,
      hangingTwips: 360,
      size: SIZE_11PT,
      bold: true,
      spaceAfter: 80,
      pageBreakBefore: true,
    }),
    makeHangingPara('1.', pend.pernyataanPembatas.butir1Lead, {
      leftTwips: 660,
      hangingTwips: 300,
      size: SIZE_11PT,
      spaceAfter: 45,
    }),
    ...pend.pernyataanPembatas.butir1Items.map((it) =>
      makeHangingPara(it.letter, it.text, {
        leftTwips: 960,
        hangingTwips: 300,
        size: SIZE_11PT,
        spaceAfter: 45,
      })
    ),
    makeHangingPara('2.', pend.pernyataanPembatas.butir2Lead, {
      leftTwips: 660,
      hangingTwips: 300,
      size: SIZE_11PT,
      spaceBefore: 60,
      spaceAfter: 45,
    }),
    ...pend.pernyataanPembatas.butir2Items.map((it) =>
      makeHangingPara(it.letter, it.text, {
        leftTwips: 960,
        hangingTwips: 300,
        size: SIZE_11PT,
        spaceAfter: 45,
      })
    ),

    // Halaman 3: D, E, F
    makeHangingPara('D.', 'Dasar Penugasan dan Tujuan Penilaian', {
      leftTwips: 360,
      hangingTwips: 360,
      size: SIZE_11PT,
      bold: true,
      spaceAfter: 80,
      pageBreakBefore: true,
    }),
    ...pend.dasarPenugasan.items.map((it) => makeHangingPara(`${it.num}.`, it.text)),

    makeHangingPara('E.', 'Peninjauan Lapangan dan Tanggal Penilaian', {
      leftTwips: 360,
      hangingTwips: 360,
      size: SIZE_11PT,
      bold: true,
      spaceBefore: 100,
      spaceAfter: 80,
    }),
    ...pend.peninjauanLapangan.items.map((it) => makeHangingPara(`${it.num}.`, it.text)),

    makeHangingPara('F.', 'Data dan Informasi yang Digunakan', {
      leftTwips: 360,
      hangingTwips: 360,
      size: SIZE_11PT,
      bold: true,
      spaceBefore: 100,
      spaceAfter: 80,
    }),
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      indent: { left: 360 },
      spacing: { before: 0, after: 80, line: LINE_115 },
      children: [
        new TextRun({ text: pend.dataDigunakan.lead, font: REPORT_FONT, size: SIZE_11PT, color: '000000' }),
      ],
    }),
    ...pend.dataDigunakan.items.map((it) => makeHangingPara(`${it.num}.`, it.text)),

    // Halaman 4: G. Daftar Istilah
    makeHangingPara('G.', 'Daftar Istilah', {
      leftTwips: 360,
      hangingTwips: 360,
      size: SIZE_11PT,
      bold: true,
      spaceAfter: 80,
      pageBreakBefore: true,
    }),
    ...pend.daftarIstilah.items.map((it) =>
      makeHangingPara(`${it.num}.`, it.text, {
        leftTwips: 720,
        hangingTwips: 360,
        size: SIZE_11PT,
        spaceAfter: 55,
      })
    ),

    // Halaman 5: II. INFORMASI TRANSAKSI, WAJIB PAJAK, DAN OBJEK PENILAIAN (A & B — Nomor 30 & 31)
    makeHangingPara('II.', 'INFORMASI TRANSAKSI, WAJIB PAJAK, DAN OBJEK PENILAIAN', {
      leftTwips: 360,
      hangingTwips: 360,
      size: SIZE_13PT,
      bold: true,
      spaceAfter: 120,
      pageBreakBefore: true,
    }),
    makeHangingPara('A.', 'Informasi Transaksi', {
      leftTwips: 360,
      hangingTwips: 360,
      size: SIZE_11PT,
      bold: true,
      spaceAfter: 70,
    }),
    ...b2.informasiTransaksi.items.slice(0, 1).map((it) => makeHangingPara(`${it.num}.`, it.text)),
    ...makeAhuTableDocx(b2.informasiTransaksi.ahuTable),
    ...b2.informasiTransaksi.items.slice(1).map((it, idx) =>
      makeHangingPara(`${it.num}.`, it.text, {
        spaceBefore: idx === 0 && b2.informasiTransaksi.ahuTable ? 100 : 0,
      })
    ),

    makeHangingPara('B.', 'Informasi Wajib Pajak', {
      leftTwips: 360,
      hangingTwips: 360,
      size: SIZE_11PT,
      bold: true,
      spaceBefore: 120,
      spaceAfter: 70,
    }),
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      indent: { left: 360 },
      spacing: { before: 0, after: 80, line: LINE_115 },
      children: [
        new TextRun({
          text: b2.informasiWajibPajak.intro,
          font: REPORT_FONT,
          size: SIZE_11PT,
          color: '000000',
        }),
      ],
    }),
    makeBoxedProfileTableDocx(b2.informasiWajibPajak.rows, 34),

    // Halaman 6: II.C. Informasi Objek Penilaian (Nomor 32)
    makeHangingPara('C.', 'Informasi Objek Penilaian', {
      leftTwips: 360,
      hangingTwips: 360,
      size: SIZE_11PT,
      bold: true,
      spaceAfter: 70,
      pageBreakBefore: true,
    }),
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      indent: { left: 360 },
      spacing: { before: 0, after: 80, line: LINE_115 },
      children: [
        new TextRun({
          text: obj.intro,
          font: REPORT_FONT,
          size: SIZE_11PT,
          color: '000000',
        }),
      ],
    }),
    new Paragraph({
      indent: { left: 360 },
      spacing: { before: 80, after: 50, line: LINE_115 },
      children: [
        new TextRun({
          text: '1. Profil Entitas Objek Penilaian',
          bold: true,
          font: REPORT_FONT,
          size: SIZE_11PT,
          color: '000000',
        }),
      ],
    }),
    makeBoxedProfileTableDocx(obj.identitasRows, 38),
    new Paragraph({
      indent: { left: 360 },
      spacing: { before: 120, after: 50, line: LINE_115 },
      children: [
        new TextRun({
          text: '2. Struktur Modal dan Porsi Saham yang Dinilai',
          bold: true,
          font: REPORT_FONT,
          size: SIZE_11PT,
          color: '000000',
        }),
      ],
    }),
    makeBoxedProfileTableDocx(obj.strukturSahamRows, 38),
    ...(financialSummaryTableDocx
      ? [
          new Paragraph({
            indent: { left: 360 },
            spacing: { before: 120, after: 50, line: LINE_115 },
            children: [
              new TextRun({
                text: '3. Ringkasan Posisi Keuangan dan Kinerja Historis (dalam Rupiah, kecuali rasio)',
                bold: true,
                font: REPORT_FONT,
                size: SIZE_11PT,
                color: '000000',
              }),
            ],
          }),
          financialSummaryTableDocx,
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            indent: { left: 360 },
            spacing: { before: 90, after: 80, line: LINE_115 },
            children: [
              new TextRun({
                text: obj.kondisiUsahaNote,
                font: REPORT_FONT,
                size: SIZE_11PT,
                color: '000000',
              }),
            ],
          }),
        ]
      : []),

    // Halaman 7: III. ANALISIS DATA — A. Analisis Ekonomi Makro (Nomor 33)
    makeHangingPara('III.', 'ANALISIS DATA', {
      leftTwips: 360,
      hangingTwips: 360,
      size: SIZE_13PT,
      bold: true,
      spaceAfter: 120,
      pageBreakBefore: true,
    }),
    makeHangingPara('A.', 'Analisis Ekonomi Makro', {
      leftTwips: 360,
      hangingTwips: 360,
      size: SIZE_11PT,
      bold: true,
      spaceAfter: 70,
    }),
    ...b3.ekonomiMakro.paragraphs.map((p) => makeIndentedBodyParaDocx(p)),
    makeIndentedBodyParaDocx(
      `Ringkasan Indikator Ekonomi Makro Indonesia (Basis T-1 Tahun ${b3.referenceYear})`,
      { bold: true, spaceBefore: 60, spaceAfter: 50 }
    ),
    macroTableDocx,

    // Halaman 8: III.B. Analisis Sektor Industri (Nomor 34)
    makeHangingPara('B.', 'Analisis Sektor Industri', {
      leftTwips: 360,
      hangingTwips: 360,
      size: SIZE_11PT,
      bold: true,
      spaceAfter: 70,
      pageBreakBefore: true,
    }),
    makeIndentedBodyParaDocx('1. Gambaran Umum Sektor dan Siklus Hidup Bisnis', {
      bold: true,
      spaceBefore: 40,
      spaceAfter: 50,
    }),
    ...b3.sektorIndustri.overviewParagraphs.map((p) => makeIndentedBodyParaDocx(p)),
    makeIndentedBodyParaDocx(b3.sektorIndustri.siklusHidupParagraph),
    ...(sectorSummaryTableDocx
      ? [
          makeIndentedBodyParaDocx('Ringkasan Parameter Sektor Industri dan Siklus Hidup Bisnis', {
            bold: true,
            spaceBefore: 60,
            spaceAfter: 45,
          }),
          sectorSummaryTableDocx,
        ]
      : []),
    makeIndentedBodyParaDocx('2. Analisis Persaingan Industri (Five Forces Porter)', {
      bold: true,
      spaceBefore: 100,
      spaceAfter: 50,
    }),
    ...b3.sektorIndustri.fiveForcesParagraphs.map((p) => makeIndentedBodyParaDocx(p)),
    ...(fiveForcesTableDocx
      ? [
          makeIndentedBodyParaDocx('Matriks Analisis Persaingan Industri (Five Forces Porter)', {
            bold: true,
            spaceBefore: 60,
            spaceAfter: 45,
          }),
          fiveForcesTableDocx,
        ]
      : []),
    makeIndentedBodyParaDocx('3. Analisis Kekuatan, Kelemahan, Peluang, dan Ancaman (SWOT)', {
      bold: true,
      spaceBefore: 100,
      spaceAfter: 50,
    }),
    ...b3.sektorIndustri.swotParagraphs.map((p) => makeIndentedBodyParaDocx(p)),
    ...(swotMatrixDocx
      ? [
          makeIndentedBodyParaDocx(
            'Matriks Analisis Kekuatan, Kelemahan, Peluang, dan Ancaman (SWOT)',
            {
              bold: true,
              spaceBefore: 60,
              spaceAfter: 45,
            }
          ),
          swotMatrixDocx,
        ]
      : []),

    // Halaman 9: III.C. Analisis Objek Penilaian (Nomor 35)
    makeHangingPara('C.', 'Analisis Objek Penilaian', {
      leftTwips: 360,
      hangingTwips: 360,
      size: SIZE_11PT,
      bold: true,
      spaceAfter: 70,
      pageBreakBefore: true,
    }),
    ...b3.objekPenilaian.performanceParagraphs.map((p) => makeIndentedBodyParaDocx(p)),
    ...(ratioSummaryTableDocx
      ? [
          makeIndentedBodyParaDocx('Ringkasan Rasio Keuangan Historis Objek Penilaian', {
            bold: true,
            spaceBefore: 60,
            spaceAfter: 45,
          }),
          ratioSummaryTableDocx,
        ]
      : []),
    ...b3.objekPenilaian.ratioInterpretationParagraphs.map((p, idx) =>
      makeIndentedBodyParaDocx(p, { spaceBefore: idx === 0 ? 80 : 0 })
    ),

    // Halaman 10: III.D. Analisis Lainnya (Nomor 36)
    makeHangingPara('D.', 'Analisis Lainnya', {
      leftTwips: 360,
      hangingTwips: 360,
      size: SIZE_11PT,
      bold: true,
      spaceAfter: 70,
      pageBreakBefore: true,
    }),
    ...b3.analisisLainnya.paragraphs.map((p) => makeIndentedBodyParaDocx(p)),

    // Halaman 11: IV. PENILAIAN — A. Proses Penilaian (Nomor 37 s.d. 41)
    makeHangingPara('IV.', 'PENILAIAN', {
      leftTwips: 360,
      hangingTwips: 360,
      size: SIZE_13PT,
      bold: true,
      spaceAfter: 120,
      pageBreakBefore: true,
    }),
    makeHangingPara('A.', 'Proses Penilaian', {
      leftTwips: 360,
      hangingTwips: 360,
      size: SIZE_11PT,
      bold: true,
      spaceAfter: 80,
    }),
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      indent: { left: 360, firstLine: 420 },
      spacing: { before: 0, after: 80, line: LINE_115 },
      children: [
        new TextRun({
          text: b4.prosesPenilaian.paragrafPembuka,
          font: REPORT_FONT,
          size: SIZE_11PT,
          color: '000000',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      indent: { left: 360, firstLine: 420 },
      spacing: { before: 0, after: 80, line: LINE_115 },
      children: [
        new TextRun({
          text: b4.prosesPenilaian.paragrafPendekatanMetode,
          font: REPORT_FONT,
          size: SIZE_11PT,
          color: '000000',
        }),
      ],
    }),
    ...b4.prosesPenilaian.pelaksanaanParagraphs.map(
      (p) =>
        new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          indent: { left: 360, firstLine: 420 },
          spacing: { before: 0, after: 80, line: LINE_115 },
          children: [
            new TextRun({
              text: p,
              font: REPORT_FONT,
              size: SIZE_11PT,
              color: '000000',
            }),
          ],
        })
    ),
    makeIndentedBodyParaDocx('Ringkasan Parameter dan Hasil Perhitungan Penilaian', {
      bold: true,
      spaceBefore: 70,
      spaceAfter: 50,
    }),
    makeBoxedProfileTableDocx(b4.prosesPenilaian.summaryRows, 44),

    // Halaman 12: IV.B. Kesimpulan Nilai & Pengesahan Tim Penilai + Mengetahui (Nomor 42 s.d. 46)
    makeHangingPara('B.', 'Kesimpulan Nilai', {
      leftTwips: 360,
      hangingTwips: 360,
      size: SIZE_11PT,
      bold: true,
      spaceAfter: 90,
      pageBreakBefore: true,
    }),
    new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      indent: { left: 360, firstLine: 420 },
      spacing: { before: 0, after: 140, line: LINE_115 },
      children: [
        new TextRun({
          text: b4.kesimpulanNilai.statementParagraph,
          font: REPORT_FONT,
          size: SIZE_11PT,
          color: '000000',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 60, after: 50, line: LINE_115 },
      children: [
        new TextRun({
          text: b4.kesimpulanNilai.nilaiFormatted,
          bold: true,
          font: REPORT_FONT,
          size: SIZE_13PT,
          color: '000000',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 220, line: LINE_115 },
      children: [
        new TextRun({
          text: b4.kesimpulanNilai.nilaiTerbilang,
          font: REPORT_FONT,
          size: SIZE_11PT,
          color: '000000',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 80, after: 40, line: LINE_115 },
      children: [
        new TextRun({
          text: 'Tim Penilai',
          bold: true,
          font: REPORT_FONT,
          size: SIZE_11PT,
          color: '000000',
        }),
      ],
    }),
    ...buildTteSignatureBlockDocx(resolvedAdminForDocxSig, {
      includeBanner: false,
      includePejabatMengetahui: true,
      includeSupervisorDate: false,
    }),
  ];

  const numberedPageFooter = new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 0, line: LINE_115 },
        children: [
          new TextRun({
            children: [PageNumber.CURRENT],
            font: REPORT_FONT,
            size: SIZE_9PT,
            color: '000000',
          }),
        ],
      }),
    ],
  });

  const doc = new Document({
    creator: admin.ketuaTimName || project.stage6.appraiserTeam || 'Tim Penilai Pajak',
    title: `Laporan Penilaian Bisnis — ${project.metadata.companyName}`,
    description:
      'Laporan Penilaian Bisnis Kriteria II untuk Tujuan Perpajakan (PMK 79/2023 & SE-2/PJ/2026)',
    sections: [
      // Section 1: Cover LPn — Tanpa Nomor Halaman
      {
        properties: {
          page: {
            margin: {
              top: 900,
              bottom: 900,
              left: 900,
              right: 900,
            },
            borders: {
              pageBorders: {
                display: PageBorderDisplay.ALL_PAGES,
                offsetFrom: PageBorderOffsetFrom.PAGE,
              },
              pageBorderTop: { style: BorderStyle.DOUBLE, size: 12, space: 20, color: '000000' },
              pageBorderRight: { style: BorderStyle.DOUBLE, size: 12, space: 20, color: '000000' },
              pageBorderBottom: { style: BorderStyle.DOUBLE, size: 12, space: 20, color: '000000' },
              pageBorderLeft: { style: BorderStyle.DOUBLE, size: 12, space: 20, color: '000000' },
            },
          },
        },
        children: coverSectionChildren,
      },
      // Section 2: Daftar Isi — Tanpa Nomor Halaman
      {
        properties: {
          type: SectionType.NEXT_PAGE,
          page: {
            margin: {
              top: 1000,
              bottom: 1000,
              left: 1100,
              right: 1100,
            },
          },
        },
        children: tocSectionChildren,
      },
      // Section 3: Bagian I. PENDAHULUAN s.d. Bagian IV. PENILAIAN — Penomoran dimulai dari angka 1
      {
        properties: {
          type: SectionType.NEXT_PAGE,
          page: {
            margin: {
              top: 1000,
              bottom: 1000,
              left: 1100,
              right: 1100,
            },
            pageNumbers: {
              start: 1,
            },
          },
        },
        footers: {
          default: numberedPageFooter,
        },
        children: pendahuluanDocxChildren,
      },
    ],
  });

  return Packer.toBlob(doc);
}
