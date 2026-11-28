import { ValuationProject, TaxPayerCategory, KkpnAdminConfig } from '../types/valuation';
import { ComputedPipelineSnapshot, computeFullDeterministicPipeline } from '../agent/toolRegistry';
import {
  getPmk79JenisNilaiByCode,
  getPmk79PenggunaanHasilByCode,
} from '../data/pmk79Pasal5Data';
import { evaluateSe2ChecklistSummary, getDefaultSe2Classification } from '../data/se2Pj2026BusinessMatrix';
import { resolveSekiSectorName } from '../data/kluDatabase';
import { getDefaultKkpnAdminConfig } from '../storage/localWorkspaceStore';
import { formatIdDecimal, formatIdInt, formatIdPct, formatIdSignedInt } from './kkpnDataBuilder';
import {
  analyzeAhuForLpn,
  buildLpnAhuTableModel,
  formatAhuPctDisplay,
  formatAktaDateIndonesian,
  LpnAhuTableModel,
  replaceSlashDatesWithIndonesian,
} from './ahuUtils';

/**
 * Konversi bilangan bulat ke teks Terbilang Bahasa Indonesia (format Title Case + "Rupiah").
 * Mendukung hingga satuan Kuadriliun secara deterministik.
 */
export function terbilangRupiah(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  if (rounded === 0) return 'Nol Rupiah';

  const isNegative = rounded < 0;
  const absVal = Math.abs(rounded);

  const units = [
    '',
    'Satu',
    'Dua',
    'Tiga',
    'Empat',
    'Lima',
    'Enam',
    'Tujuh',
    'Delapan',
    'Sembilan',
    'Sepuluh',
    'Sebelas',
  ];

  const convertUnderThousand = (n: number): string => {
    if (n === 0) return '';
    if (n < 12) return units[n];
    if (n < 20) return `${units[n - 10]} Belas`;
    if (n < 100) {
      const tens = Math.floor(n / 10);
      const rem = n % 10;
      return `${units[tens]} Puluh${rem > 0 ? ` ${convertUnderThousand(rem)}` : ''}`;
    }
    const hundreds = Math.floor(n / 100);
    const rem = n % 100;
    const prefix = hundreds === 1 ? 'Seratus' : `${units[hundreds]} Ratus`;
    return `${prefix}${rem > 0 ? ` ${convertUnderThousand(rem)}` : ''}`;
  };

  const scales = ['', 'Ribu', 'Juta', 'Miliar', 'Triliun', 'Kuadriliun'];
  const parts: string[] = [];
  let remaining = absVal;
  let scaleIdx = 0;

  while (remaining > 0 && scaleIdx < scales.length) {
    const chunk = remaining % 1000;
    if (chunk > 0) {
      if (scaleIdx === 1 && chunk === 1) {
        parts.unshift('Seribu');
      } else {
        const chunkWords = convertUnderThousand(chunk);
        parts.unshift(scales[scaleIdx] ? `${chunkWords} ${scales[scaleIdx]}` : chunkWords);
      }
    }
    remaining = Math.floor(remaining / 1000);
    scaleIdx += 1;
  }

  const words = parts.join(' ').replace(/\s+/g, ' ').trim();
  return `${isNegative ? 'Minus ' : ''}${words} Rupiah`;
}

export interface LpnTocEntry {
  id: string;
  level: 1 | 2;
  code: string;
  title: string;
  page: number | null;
  bold?: boolean;
}

export interface LpnLetteredItem {
  letter: string;
  text: string;
}

export interface LpnNumberedItem {
  num: number;
  text: string;
}

export interface LpnKeyValueRow {
  label: string;
  value: string;
}

export interface LpnFinancialSummaryRow {
  label: string;
  values: string[];
  isBold?: boolean;
}

export interface LpnBagianIIModel {
  informasiTransaksi: {
    items: LpnNumberedItem[];
    ahuTable: LpnAhuTableModel | null;
  };
  informasiWajibPajak: {
    intro: string;
    rows: LpnKeyValueRow[];
  };
  informasiObjekPenilaian: {
    intro: string;
    identitasRows: LpnKeyValueRow[];
    strukturSahamRows: LpnKeyValueRow[];
    financialYears: number[];
    financialRows: LpnFinancialSummaryRow[];
    kondisiUsahaNote: string;
  };
}

export interface LpnMacroIndicatorRow {
  indicator: string;
  value: string;
  source: string;
}

export interface LpnRatioRow {
  label: string;
  values: string[];
  isSectionHeader?: boolean;
  isBold?: boolean;
}

export interface LpnFiveForcesRow {
  aspect: string;
  intensity: string;
  keyFactorsAndImplication: string;
}

export interface LpnSwotMatrix {
  strengths: string[];
  weaknesses: string[];
  opportunities: string[];
  threats: string[];
}

export interface LpnBagianIIIModel {
  referenceYear: number;
  ekonomiMakro: {
    paragraphs: string[];
    indicatorRows: LpnMacroIndicatorRow[];
  };
  sektorIndustri: {
    overviewParagraphs: string[];
    siklusHidupParagraph: string;
    sectorSummaryRows: LpnKeyValueRow[];
    fiveForcesParagraphs: string[];
    fiveForcesRows: LpnFiveForcesRow[];
    swotParagraphs: string[];
    swotMatrix: LpnSwotMatrix | null;
  };
  objekPenilaian: {
    performanceParagraphs: string[];
    ratioYears: number[];
    ratioRows: LpnRatioRow[];
    ratioInterpretationParagraphs: string[];
  };
  analisisLainnya: {
    paragraphs: string[];
  };
}

export interface LpnBagianIVModel {
  prosesPenilaian: {
    paragrafPembuka: string;
    paragrafPendekatanMetode: string;
    pelaksanaanParagraphs: string[];
    summaryRows: LpnKeyValueRow[];
  };
  kesimpulanNilai: {
    statementParagraph: string;
    nilaiRp: number;
    nilaiFormatted: string;
    nilaiTerbilang: string;
  };
  pengesahan: {
    kotaTanggal: string;
    anggotaName: string;
    ketuaName: string;
    supervisorName: string;
    mengetahuiJabatan: string;
    mengetahuiName: string;
  };
}

export interface LpnFrontMatterModel {
  tocEntries: LpnTocEntry[];
  pendahuluan: {
    sertifikasiLead: string;
    sertifikasiItems: LpnLetteredItem[];
    ringkasanNilai: {
      objekPenilaian: string;
      lokasiObjekPenilaian: string;
      wpNpwp: string;
      wpNama: string;
      wpAlamat: string;
      gambaranUmum: string;
      tanggalPenilaian: string;
      kesimpulanJudul: string;
      kesimpulanSubjudul: string;
      kesimpulanNilaiRp: number;
      kesimpulanNilaiFormatted: string;
      kesimpulanNilaiTerbilang: string;
    };
    pernyataanPembatas: {
      butir1Lead: string;
      butir1Items: LpnLetteredItem[];
      butir2Lead: string;
      butir2Items: LpnLetteredItem[];
    };
    dasarPenugasan: {
      items: LpnNumberedItem[];
    };
    peninjauanLapangan: {
      jenisPelaksanaan: 'kantor' | 'lapangan';
      items: LpnNumberedItem[];
    };
    dataDigunakan: {
      lead: string;
      items: LpnNumberedItem[];
    };
    daftarIstilah: {
      items: LpnNumberedItem[];
    };
  };
  bagianII: LpnBagianIIModel;
  bagianIII: LpnBagianIIIModel;
  bagianIV: LpnBagianIVModel;
}

export type UppnLevel = 'kpp' | 'kanwil' | 'kpdjp';

export function getDefaultJabatanByUppnLevel(level: UppnLevel): string {
  switch (level) {
    case 'kanwil':
      return 'Kepala Bidang yang Memiliki Tugas dan Fungsi di Bidang Penilaian';
    case 'kpdjp':
      return 'Kepala Subdirektorat yang Memiliki Tugas dan Fungsi di Bidang Penilaian';
    case 'kpp':
    default:
      return 'Kepala Unit Pelaksana Penilaian';
  }
}

export function detectUppnLevelFromUnitName(unitName?: string): UppnLevel {
  const lower = (unitName ?? '').toLowerCase();
  if (
    lower.includes('direktorat') ||
    lower.includes('subdirektorat') ||
    lower.includes('kpdjp') ||
    lower.includes('kantor pusat')
  ) {
    return 'kpdjp';
  }
  if (lower.includes('kanwil') || lower.includes('kantor wilayah')) {
    return 'kanwil';
  }
  return 'kpp';
}

/**
 * Menentukan jabatan pejabat "Mengetahui" (Nomor 46 Lampiran SE-2/PJ/2026):
 * - Menggunakan input manual jika diisi oleh penilai.
 * - Jika kosong atau masih default generik, mengikuti tingkat UPPn (KPP / Kanwil DJP / Direktorat KPDJP).
 */
export function resolvePejabatMengetahuiJabatan(admin: KkpnAdminConfig): string {
  const custom = admin.pejabatMengetahuiJabatan?.trim();
  const inferredLevel: UppnLevel =
    admin.uppnLevel ?? detectUppnLevelFromUnitName(admin.namaUnitKerja);
  if (custom && custom !== 'Kepala Kantor Pelayanan Pajak') {
    return custom;
  }
  return getDefaultJabatanByUppnLevel(inferredLevel);
}

function getTaxpayerCategoryLabel(category: TaxPayerCategory): string {
  switch (category) {
    case 'wp_op_non_bursa':
      return 'Wajib Pajak Orang Pribadi Dalam Negeri (Pengalihan Saham Non-Bursa, Pasal 17 UU PPh jo. UU HPP)';
    case 'wp_badan_non_bursa':
      return 'Wajib Pajak Badan Dalam Negeri (Pengalihan Saham Non-Bursa, Pasal 17 / Pasal 31E UU PPh)';
    case 'saham_bursa_final':
      return 'Penjual Saham di Bursa Efek (PPh Final Pasal 4 ayat (2), 0,1% Bruto)';
    case 'wpln_pasal_26':
      return 'Wajib Pajak Luar Negeri / WPLN (PPh Pasal 26 ayat (2) jo. PMK-258/PMK.03/2008)';
    default:
      return 'Wajib Pajak Dalam Negeri';
  }
}

function resolveApproachLabelForLpn(
  project: ValuationProject,
  snapshot: ComputedPipelineSnapshot
): string {
  const se2State = project.stage2.se2Classification ?? getDefaultSe2Classification();
  const se2Summary = evaluateSe2ChecklistSummary(se2State);
  const val = snapshot.valuation;

  if (val.activeApproachMode === 'ntav') {
    return 'Pendekatan Aset (metode Net Tangible Asset Value / NTAV)';
  }
  if (val.activeApproachMode === 'reconciled') {
    return `rekonsiliasi Pendekatan Pendapatan (DCF ${val.activeDcfMethod ?? 'FCFF'}), Pendekatan Pasar (Multiples Pembanding), dan Pendekatan Aset (NTAV)`;
  }
  if (se2Summary.selectedApproach === 'Pendekatan Pasar') {
    return 'Pendekatan Pasar (Market Approach)';
  }
  if (se2Summary.selectedApproach === 'Pendekatan Aset') {
    return 'Pendekatan Aset (Asset-Based Approach)';
  }
  return `Pendekatan Pendapatan (metode Discounted Cash Flow / DCF ${val.activeDcfMethod ?? 'FCFF'})`;
}

/**
 * Membangun model deterministik Daftar Isi dan Bagian I. PENDAHULUAN (Subbagian A s.d. G)
 * mengacu pada Lampiran SE-2/PJ/2026 Nomor (11) sampai dengan Nomor (29).
 * Penomoran halaman dimulai dari angka 1 pada I. PENDAHULUAN (Cover & Daftar Isi tanpa nomor halaman).
 */
export function buildLpnFrontMatterModel(
  project: ValuationProject,
  snapshotOverride?: ComputedPipelineSnapshot
): LpnFrontMatterModel {
  const snapshot = snapshotOverride ?? computeFullDeterministicPipeline(project);
  const valYear = project.metadata.valuationYear || project.stage2.valuationYear;
  const lastSptYear = project.metadata.lastSptYear || valYear - 1;
  const refYear = snapshot.costOfCapital.referenceYear || lastSptYear;

  const admin = {
    ...getDefaultKkpnAdminConfig(project.stage6.appraiserTeam || project.createdByName, valYear),
    ...(project.stage6.kkpnAdmin ?? {}),
  };

  const jenisNilai = getPmk79JenisNilaiByCode(project.metadata.pmk79JenisNilaiCode);
  const penggunaanHasil = getPmk79PenggunaanHasilByCode(project.metadata.pmk79PenggunaanHasilCode);

  const wf = snapshot.stage4Bundle.waterfall;
  const totalShares = wf.totalShares || project.metadata.totalSharesOutstanding || 0;
  const sharesTransferred = wf.sharesTransferred || project.metadata.sharesOwnedOrTransferred || 0;
  const ownershipPct = wf.ownershipPct || (totalShares > 0 ? (sharesTransferred / totalShares) * 100 : 0);
  const ownershipPctStr = formatIdPct(ownershipPct, 2);

  const companyName = project.metadata.companyName?.trim() || '-';
  const companyAddress = project.metadata.address?.trim() || '-';
  const taxpayerName = project.metadata.taxpayerName?.trim() || '-';
  const taxpayerNpwp = project.metadata.taxpayerNpwp?.trim() || '-';
  const taxpayerAddress = project.metadata.taxpayerAddress?.trim() || '-';
  const formatDateOrFallback = (raw?: string, fallback = '-'): string => {
    const trimmed = raw?.trim() || '';
    if (!trimmed) return fallback;
    return formatAktaDateIndonesian(trimmed) || trimmed;
  };
  const tanggalPenilaian = formatDateOrFallback(project.stage6.valuationDate, '-');
  const tanggalLaporan = formatDateOrFallback(admin.tanggalKkpn, '-');
  const nomorSppn = admin.nomorSppn?.trim() || 'PRIN-..../..../..../20..';
  const tanggalSppn = formatDateOrFallback(admin.tanggalSppn, '-');

  // Nomor (11): Objek Penilaian
  const objekPenilaian =
    ownershipPct > 0
      ? `${ownershipPctStr} Saham ${companyName} (${formatIdInt(sharesTransferred)} dari ${formatIdInt(totalShares)} lembar saham)`
      : `Saham ${companyName}`;
  const objekPenilaianRingkas =
    ownershipPct > 0 ? `${ownershipPctStr} saham ${companyName}` : `saham ${companyName}`;

  // Kesimpulan Nilai dari Tahap 4 (Nilai Pasar Wajar porsi saham objek penilaian)
  const kesimpulanNilaiRp = Math.round(snapshot.valuation.fairValueTransferredPortion || 0);
  const kesimpulanNilaiFormatted = `Rp${formatIdInt(kesimpulanNilaiRp)},-`;
  const kesimpulanNilaiTerbilang = `(${terbilangRupiah(kesimpulanNilaiRp)})`;

  // Nomor (16) & (17): Gambaran Umum
  const nomor16 = `${jenisNilai.officialText} (PMK Nomor 79 Tahun 2023 Pasal 5 ayat (1) huruf ${jenisNilai.code})`;
  const nomor17 = `transaksi pengalihan ${objekPenilaianRingkas} milik ${taxpayerName} untuk digunakan sebagai ${penggunaanHasil.officialText} (PMK Nomor 79 Tahun 2023 Pasal 5 ayat (2) huruf ${penggunaanHasil.code})`;
  const gambaranUmum = `Penilaian dilakukan untuk memperoleh nilai bisnis yang digunakan untuk menentukan ${nomor16} karena adanya ${nomor17}.`;

  // Nomor (19)–(22): Pernyataan dan Syarat yang Membatasi
  const nomor19 = `${objekPenilaianRingkas} (Penilaian Bisnis Kriteria II)`;
  const nomor20 = `${tanggalLaporan} (meliputi laporan keuangan historis SPT Tahunan sampai dengan Tahun Buku ${lastSptYear} serta data makroekonomi dan pasar modal Basis T-1 tahun ${refYear})`;
  const nomor21 = `pasar bisnis (${jenisNilai.shortTitle})`;
  const nomor22 = resolveApproachLabelForLpn(project, snapshot);

  // Nomor (26) & (27): Jenis Pelaksanaan Penilaian (Kantor / Lapangan)
  const jenisPelaksanaan: 'kantor' | 'lapangan' =
    admin.jenisPelaksanaanPenilaian === 'lapangan' ? 'lapangan' : 'kantor';
  const jenisPelaksanaanLabel = jenisPelaksanaan === 'lapangan' ? 'Lapangan' : 'Kantor';
  const definisiPelaksanaan =
    jenisPelaksanaan === 'lapangan'
      ? 'Penilaian yang dilakukan oleh Penilai dengan melakukan peninjauan lapangan secara langsung terhadap keberadaan, kondisi, kegiatan usaha, dan/atau konfirmasi kepada manajemen pada lokasi objek Penilaian sesuai ketentuan Peraturan Menteri Keuangan Nomor 79 Tahun 2023'
      : 'Penilaian yang dilakukan oleh Penilai berdasarkan data dan informasi yang tersedia pada basis data perpajakan, data yang diperoleh dari Wajib Pajak, dan/atau sumber informasi eksternal lainnya tanpa melakukan peninjauan lapangan secara fisik ke lokasi objek Penilaian sesuai ketentuan Peraturan Menteri Keuangan Nomor 79 Tahun 2023';

  // Subbagian F: Data dan Informasi yang Digunakan (ditarik otomatis dari kasus)
  const histYears = snapshot.historicalMetrics.map((h) => h.year);
  const histRange =
    histYears.length > 0
      ? histYears.length === 1
        ? `Tahun Buku ${histYears[0]}`
        : `Tahun Buku ${histYears[0]} s.d. ${histYears[histYears.length - 1]}`
      : `Tahun Buku s.d. ${lastSptYear}`;
  const proFormaRows = snapshot.proForma.rows;
  const projRange =
    proFormaRows.length > 0
      ? `Tahun ${proFormaRows[0].year} s.d. ${proFormaRows[proFormaRows.length - 1].year}`
      : `Tahun ${valYear} s.d. ${valYear + 4}`;

  const dataDigunakanItems: LpnNumberedItem[] = [
    {
      num: 1,
      text: `Surat Pemberitahuan (SPT) Tahunan Pajak Penghasilan Badan beserta Transkrip Kutipan Elemen Laporan Keuangan (Lampiran 8A) ${companyName} ${histRange} yang diperoleh dari basis data perpajakan dan/atau Wajib Pajak;`,
    },
    {
      num: 2,
      text: `Data identitas Wajib Pajak (${taxpayerName}, NPWP ${taxpayerNpwp}), profil entitas objek penilaian (${companyName}, NPWP ${project.metadata.npwp || '-'}), struktur permodalan (${formatIdInt(totalShares)} lembar saham beredar, nominal Rp${formatIdInt(project.metadata.parValuePerShare)}/lembar), serta informasi transaksi pengalihan ${formatIdInt(sharesTransferred)} lembar saham (${ownershipPctStr});`,
    },
    {
      num: 3,
      text: `Data makroekonomi Indonesia Basis T-1 (Tahun ${refYear}) meliputi pertumbuhan PDB riil nasional, inflasi IHK, BI Rate, dan suku bunga Kredit Investasi Bank Umum yang bersumber dari Statistik Ekonomi dan Keuangan Indonesia (SEKI) Bank Indonesia (www.bi.go.id) dan Badan Pusat Statistik (www.bps.go.id), serta imbal hasil SBN tenor 10 tahun (risk-free rate) dari PHEI/IBPA/Kementerian Keuangan;`,
    },
    {
      num: 4,
      text: `Data sektor industri KLU ${snapshot.macroBenchmark.klu.code} (${snapshot.macroBenchmark.klu.name}) pada SEKI Tabel VII.1/VII.2 Bank Indonesia serta parameter risiko pasar dan industri (Unlevered Beta, Equity Risk Premium, Country Risk Premium, dan Credit Default Spread sektor "${snapshot.macroBenchmark.damodaranSector}") yang bersumber dari basis data Aswath Damodaran Basis T-1 (Tahun ${refYear});`,
    },
    {
      num: 5,
      text: `Model proyeksi laporan keuangan pro-forma 5 tahun (${projRange}), perhitungan tingkat diskonto (Cost of Equity / WACC), analisis penyesuaian DLOC dan DLOM, serta Kertas Kerja Penilaian (KKPn SE-2/PJ/2026) Bisnis Kriteria II; dan`,
    },
    {
      num: 6,
      text: `Data perusahaan pembanding (Bursa Efek Indonesia / www.idx.co.id) dan ketentuan peraturan perundang-undangan perpajakan terkait (PMK Nomor 79 Tahun 2023, SE-2/PJ/2026, serta UU PPh jo. UU HPP Nomor 7 Tahun 2021).`,
    },
  ];

  // Subbagian G: Daftar Istilah (Butir 1–7 resmi SE-2/PJ/2026 + Butir 8–14 Nomor (29) sesuai PMK 79/2023)
  const daftarIstilahItems: LpnNumberedItem[] = [
    {
      num: 1,
      text: 'Penilaian untuk tujuan perpajakan yang selanjutnya disebut Penilaian adalah serangkaian kegiatan dalam rangka menentukan nilai atas objek Penilaian pada saat tertentu yang dilaksanakan secara objektif dan profesional berdasarkan suatu standar Penilaian dalam rangka melaksanakan ketentuan peraturan perundang-undangan di bidang perpajakan.',
    },
    {
      num: 2,
      text: 'Penilai Pajak yang selanjutnya disebut Penilai adalah pegawai negeri sipil di lingkungan Direktorat Jenderal Pajak yang diberi tugas, wewenang, dan tanggung jawab untuk melaksanakan Penilaian.',
    },
    {
      num: 3,
      text: 'Tanggal Penilaian (cut off date) adalah tanggal pada saat nilai, hasil Penilaian, atau perhitungan manfaat ekonomi dinyatakan.',
    },
    {
      num: 4,
      text: 'Tanggal Laporan Penilaian adalah tanggal ditandatanganinya Laporan Penilaian oleh Penilai.',
    },
    {
      num: 5,
      text: 'Pendekatan Penilaian adalah suatu cara untuk menentukan nilai dengan menggunakan metode Penilaian.',
    },
    {
      num: 6,
      text: 'Metode Penilaian adalah suatu cara atau rangkaian cara tertentu dalam melakukan Penilaian.',
    },
    {
      num: 7,
      text: 'Laporan Penilaian adalah laporan tertulis atas rangkaian kegiatan dalam rangka menentukan nilai atas objek Penilaian pada saat tertentu yang dilaksanakan secara objektif dan profesional.',
    },
    {
      num: 8,
      text: 'Penilaian Bisnis adalah kegiatan Penilaian untuk menentukan nilai suatu entitas bisnis, penyertaan modal/saham, surat berharga, dan/atau hak kepemilikan atas perusahaan sebagaimana diatur dalam Peraturan Menteri Keuangan Nomor 79 Tahun 2023.',
    },
    {
      num: 9,
      text: "Nilai Pasar (Market Value / Fair Market Value) adalah estimasi sejumlah uang yang dapat diperoleh dari hasil penukaran suatu aset atau liabilitas pada Tanggal Penilaian, antara pembeli yang berminat membeli dengan penjual yang berminat menjual, dalam suatu transaksi bebas ikatan (arm's length transaction), yang pemasarannya dilakukan secara layak, di mana kedua pihak masing-masing bertindak atas dasar pemahaman yang dimilikinya, kehati-hatian, dan tanpa paksaan.",
    },
    {
      num: 10,
      text: 'Pendekatan Pendapatan (Income Approach) adalah Pendekatan Penilaian yang menghasilkan indikasi nilai dengan mengonversi arus kas atau manfaat ekonomi masa depan menjadi nilai kini tunggal pada Tanggal Penilaian, antara lain melalui metode Arus Kas Terdiskonto (Discounted Cash Flow / DCF).',
    },
    {
      num: 11,
      text: 'Weighted Average Cost of Capital (WACC) adalah biaya modal rata-rata tertimbang yang mencerminkan tingkat pengembalian minimum yang disyaratkan oleh seluruh penyedia modal (ekuitas dan utang berbunga) sesuai struktur permodalan objek Penilaian dan digunakan sebagai tingkat diskonto pada metode DCF.',
    },
    {
      num: 12,
      text: 'Discount for Lack of Control (DLOC) adalah diskon atau pengurangan nilai atas kepemilikan saham minoritas untuk mencerminkan keterbatasan atau tidak adanya hak kendali terhadap kebijakan operasional, keuangan, dan pembagian dividen perusahaan.',
    },
    {
      num: 13,
      text: 'Discount for Lack of Marketability (DLOM) adalah diskon atau pengurangan nilai atas saham perusahaan tertutup (non-publik) untuk mencerminkan keterbatasan likuiditas serta ketidakmudahan memperjualbelikan saham secara cepat di pasar terbuka dibandingkan saham perusahaan publik.',
    },
    {
      num: 14,
      text: 'Pendekatan Pasar (Market Approach) dan Pendekatan Aset (Asset-Based Approach) adalah Pendekatan Penilaian pembanding yang masing-masing menentukan indikasi nilai berdasarkan kelipatan pasar perusahaan/transaksi pembanding (PER, PBV, EV/EBITDA) serta penyesuaian nilai pasar wajar aset bersih berwujud (Net Tangible Asset Value / NTAV) sesuai PMK Nomor 79 Tahun 2023.',
    },
  ];

  // Daftar Isi resmi SE-2/PJ/2026 dengan pemetaan nomor halaman mulai dari 1 pada I. PENDAHULUAN
  const tocEntries: LpnTocEntry[] = [
    { id: 'bab_1', level: 1, code: 'I.', title: 'PENDAHULUAN', page: 1, bold: true },
    { id: 'bab_1_a', level: 2, code: 'A.', title: 'Sertifikasi Nilai', page: 1 },
    { id: 'bab_1_b', level: 2, code: 'B.', title: 'Ringkasan Nilai', page: 1 },
    { id: 'bab_1_c', level: 2, code: 'C.', title: 'Pernyataan Asumsi dan Syarat yang Membatasi', page: 2 },
    { id: 'bab_1_d', level: 2, code: 'D.', title: 'Dasar Penugasan dan Tujuan Penilaian', page: 3 },
    { id: 'bab_1_e', level: 2, code: 'E.', title: 'Peninjauan Lapangan dan Tanggal Penilaian', page: 3 },
    { id: 'bab_1_f', level: 2, code: 'F.', title: 'Data dan Informasi yang Digunakan', page: 3 },
    { id: 'bab_1_g', level: 2, code: 'G.', title: 'Daftar Istilah', page: 4 },

    {
      id: 'bab_2',
      level: 1,
      code: 'II.',
      title: 'INFORMASI TRANSAKSI, WAJIB PAJAK, DAN OBJEK PENILAIAN',
      page: 5,
      bold: true,
    },
    { id: 'bab_2_a', level: 2, code: 'A.', title: 'Informasi Transaksi', page: 5 },
    { id: 'bab_2_b', level: 2, code: 'B.', title: 'Informasi Wajib Pajak', page: 5 },
    { id: 'bab_2_c', level: 2, code: 'C.', title: 'Informasi Objek Penilaian', page: 6 },

    { id: 'bab_3', level: 1, code: 'III.', title: 'ANALISIS DATA', page: 7, bold: true },
    { id: 'bab_3_a', level: 2, code: 'A.', title: 'Analisis Ekonomi Makro', page: 7 },
    { id: 'bab_3_b', level: 2, code: 'B.', title: 'Analisis Sektor Industri', page: 8 },
    { id: 'bab_3_c', level: 2, code: 'C.', title: 'Analisis Objek Penilaian', page: 9 },
    { id: 'bab_3_d', level: 2, code: 'D.', title: 'Analisis Lainnya', page: 10 },

    { id: 'bab_4', level: 1, code: 'IV.', title: 'PENILAIAN', page: 11, bold: true },
    { id: 'bab_4_a', level: 2, code: 'A.', title: 'Proses Penilaian', page: 11 },
    { id: 'bab_4_b', level: 2, code: 'B.', title: 'Kesimpulan Nilai', page: 12 },

    { id: 'lampiran', level: 1, code: '', title: 'Lampiran', page: null, bold: true },
    { id: 'lampiran_1', level: 2, code: '1.', title: 'Surat Perintah Penilaian', page: null },
    { id: 'lampiran_2', level: 2, code: '2.', title: 'Kertas Kerja Penilaian', page: null },
    {
      id: 'lampiran_3',
      level: 2,
      code: '3.',
      title: 'Data pendukung lainnya',
      page: null,
    },
  ];

  // ============================================================================
  // BAGIAN II. INFORMASI TRANSAKSI, WAJIB PAJAK, DAN OBJEK PENILAIAN (No. 30–32)
  // ============================================================================
  const se2State = project.stage2.se2Classification ?? getDefaultSe2Classification();
  const se2Summary = evaluateSe2ChecklistSummary(se2State);
  const se2CategoryLabel = se2Summary.category.title.replace(/\s*—\s*/g, ', ');
  const se2ConditionLabel = se2Summary.condition.title.replace(/\s*—\s*/g, ' - ');
  const sekiSectorName =
    snapshot.macroBenchmark.sekiSectorName ||
    resolveSekiSectorName(project.metadata.sekiSectorId || snapshot.macroBenchmark.sekiSectorId);

  const parValuePerShare = Math.round(project.metadata.parValuePerShare || 0);
  const parValueTotal = Math.round(totalShares * parValuePerShare);
  const acqCostPerShare = Math.round(
    project.metadata.acquisitionCostPerShare ?? project.metadata.parValuePerShare ?? 0
  );
  const totalAcqCost = Math.round(sharesTransferred * acqCostPerShare);
  const txDateStr = formatDateOrFallback(project.metadata.transactionDate, tanggalPenilaian);
  const controlStatusLabel =
    ownershipPct > 50
      ? 'Kepemilikan Mayoritas / Pengendali (> 50%)'
      : ownershipPct === 50
        ? 'Kepemilikan Bersama (50%)'
        : 'Kepemilikan Minoritas / Non-Pengendali (< 50%)';
  const parValueClause =
    parValuePerShare > 0
      ? ` dengan nilai nominal Rp${formatIdInt(parValuePerShare)} per lembar`
      : '';

  const statutoryTaxTreatmentText = (() => {
    switch (project.metadata.taxpayerCategory) {
      case 'wp_op_non_bursa':
        return 'berdasarkan Pasal 4 ayat (1) huruf d dan Pasal 17 ayat (1) huruf a Undang-Undang PPh sebagaimana telah diubah terakhir dengan UU HPP, keuntungan karena penjualan atau pengalihan saham perusahaan yang tidak diperdagangkan di bursa efek merupakan objek Pajak Penghasilan yang dikenai tarif progresif Wajib Pajak Orang Pribadi berdasarkan nilai pasar wajar yang seharusnya diterima atau diperoleh';
      case 'wp_badan_non_bursa':
        return 'berdasarkan Pasal 4 ayat (1) huruf d, Pasal 17 ayat (1) huruf b, dan ketentuan terkait dalam Undang-Undang PPh sebagaimana telah diubah terakhir dengan UU HPP, keuntungan karena penjualan atau pengalihan saham perusahaan yang tidak diperdagangkan di bursa efek merupakan objek Pajak Penghasilan Badan yang dihitung berdasarkan nilai pasar wajar yang seharusnya diterima atau diperoleh';
      case 'saham_bursa_final':
        return 'berdasarkan Pasal 4 ayat (2) huruf c Undang-Undang PPh beserta peraturan pelaksanaannya, transaksi penjualan saham di bursa efek dikenai Pajak Penghasilan yang bersifat final atas nilai bruto transaksi sesuai nilai yang seharusnya diterima atau diperoleh';
      case 'wpln_pasal_26':
        return 'berdasarkan Pasal 26 ayat (2) Undang-Undang PPh jo. Peraturan Menteri Keuangan Nomor 258/PMK.03/2008 serta ketentuan Persetujuan Penghindaran Pajak Berganda (P3B) apabila berlaku, atas penghasilan dari penjualan atau pengalihan saham perusahaan tertutup di Indonesia oleh Wajib Pajak Luar Negeri terutang pemotongan PPh Pasal 26 berdasarkan harga jual atau nilai pasar wajar';
      default:
        return 'berdasarkan ketentuan Undang-Undang PPh sebagaimana telah diubah terakhir dengan UU HPP, penghasilan atau keuntungan dari pengalihan saham merupakan objek Pajak Penghasilan yang penghitungannya mengacu pada nilai pasar wajar yang seharusnya diterima atau diperoleh';
    }
  })();

  // Analisis Data Transaksi AHU (opsional — apabila belum diisi, narasi tetap berjalan normal tanpa placeholder)
  const ahuSummary = analyzeAhuForLpn(project.ahuData);
  const ahuTable = buildLpnAhuTableModel(project.ahuData, companyName);

  const buildAhuLegalMetadataSentence = (): string => {
    const metaAhu = ahuSummary?.ahuMetadata;
    if (!metaAhu) return '';

    const activeNotaris = metaAhu.namaNotaris2 || metaAhu.namaNotaris1;
    const activeSk = metaAhu.nomorSk2 || metaAhu.nomorSk1;
    const activeSkDate = metaAhu.nomorSk2 ? metaAhu.tanggalSk2 : metaAhu.tanggalSk1;

    const sentences: string[] = [];

    if (activeNotaris && activeSk) {
      const skDateClause = activeSkDate
        ? ` tanggal ${replaceSlashDatesWithIndonesian(activeSkDate)}`
        : '';
      sentences.push(
        `Perubahan akta tersebut dibuat di hadapan Notaris ${activeNotaris} dan telah tercatat pada sistem Administrasi Hukum Umum Kementerian Hukum dan Hak Asasi Manusia berdasarkan Nomor ${activeSk}${skDateClause}.`
      );
    } else if (activeSk) {
      const skDateClause = activeSkDate
        ? ` tanggal ${replaceSlashDatesWithIndonesian(activeSkDate)}`
        : '';
      sentences.push(
        `Perubahan data perseroan tersebut telah tercatat pada sistem Administrasi Hukum Umum Kementerian Hukum dan Hak Asasi Manusia berdasarkan Nomor ${activeSk}${skDateClause}.`
      );
    } else if (activeNotaris) {
      sentences.push(
        `Perubahan akta perseroan tersebut dibuat di hadapan Notaris ${activeNotaris}.`
      );
    }

    if (metaAhu.modalDasarTotal && metaAhu.modalDasarTotal > 0) {
      const modalDasarLembarClause =
        metaAhu.modalDasarLembar && metaAhu.modalDasarLembar > 0
          ? ` yang terbagi atas ${formatIdInt(metaAhu.modalDasarLembar)} lembar saham`
          : '';
      sentences.push(
        `Sesuai catatan profil hukum perseroan, modal dasar entitas tercatat sebesar Rp${formatIdInt(metaAhu.modalDasarTotal)}${modalDasarLembarClause}.`
      );
    }

    return sentences.join(' ');
  };

  const buildAhuTransitionSentence = (): string => {
    if (!ahuSummary) {
      return 'Transaksi pengalihan saham perusahaan tertutup tersebut merupakan peristiwa perpajakan yang menjadi objek pengujian kewajaran nilai dalam kegiatan Penilaian Bisnis ini.';
    }

    const fromNames = ahuSummary.reducingParties
      .slice(0, 3)
      .map((p) => p.name)
      .join(', ');
    const toNames = ahuSummary.increasingParties
      .slice(0, 3)
      .map((p) => p.name)
      .join(', ');
    const legalMetadataSentence = buildAhuLegalMetadataSentence();

    if (ahuSummary.hasBothDeeds) {
      const deedSpan = `berdasarkan perbandingan data Administrasi Hukum Umum (AHU) antara ${ahuSummary.akta1Prose} dan ${ahuSummary.akta2Prose}`;
      const coreSentence =
        fromNames && toNames
          ? `Tercatat ${deedSpan}, terjadi perubahan komposisi kepemilikan saham yang meliputi pengurangan kepemilikan pada pihak ${fromNames} dan penambahan atau pengambilalihan saham oleh ${toNames}, dengan total saham beredar sebesar ${formatIdInt(ahuSummary.totals.totalSaham2)} lembar.`
          : `Tercatat ${deedSpan}, terjadi perubahan susunan pemegang saham dan modal disetor pada ${companyName} dari total ${formatIdInt(ahuSummary.totals.totalSaham1)} lembar saham menjadi ${formatIdInt(ahuSummary.totals.totalSaham2)} lembar saham.`;
      return [coreSentence, legalMetadataSentence].filter(Boolean).join(' ');
    }

    const activeDeedLabel = ahuSummary.totals.hasDataAkta2
      ? ahuSummary.akta2Prose
      : ahuSummary.akta1Prose;
    const activeTotalShares = ahuSummary.totals.hasDataAkta2
      ? ahuSummary.totals.totalSaham2
      : ahuSummary.totals.totalSaham1;
    const coreSentence = `Berdasarkan data Administrasi Hukum Umum (AHU) pada ${activeDeedLabel}, susunan modal ditempatkan dan disetor pada ${companyName} tercatat sebanyak ${formatIdInt(activeTotalShares)} lembar saham yang menjadi acuan peristiwa pengalihan saham dalam Penilaian Bisnis ini.`;
    return [coreSentence, legalMetadataSentence].filter(Boolean).join(' ');
  };

  const buildBagianIIItem2Text = (): string => {
    if (!ahuSummary) {
      return `Atas transaksi pengalihan saham pada ${companyName} tersebut terdapat indikasi ketidakpatuhan berupa potensi nilai transaksi yang digunakan oleh Wajib Pajak belum mencerminkan nilai pasar wajar yang seharusnya diterima atau diperoleh sesuai kondisi bisnis entitas. Sehubungan dengan hal tersebut, diperlukan pengujian kewajaran nilai transaksi melalui kegiatan Penilaian untuk tujuan perpajakan per tanggal penilaian ${tanggalPenilaian}.`;
    }

    const hasExplicitRelatedParty = ahuSummary.selectedRelatedPartyBases.length > 0;
    const relatedPartyClause = hasExplicitRelatedParty
      ? `memperlihatkan adanya unsur hubungan istimewa di antara para pihak yang bertransaksi melalui ${ahuSummary.relatedPartyPhrase}`
      : `mengindikasikan adanya keterkaitan atau hubungan istimewa di antara para pihak yang bertransaksi, baik yang timbul melalui ${ahuSummary.relatedPartyPhrase}`;

    const customNoteClause = ahuSummary.relatedPartyNotes
      ? ` (${replaceSlashDatesWithIndonesian(ahuSummary.relatedPartyNotes.replace(/\.$/, ''))})`
      : '';

    const deedContext = ahuSummary.hasBothDeeds
      ? `Perubahan dan pengalihan kepemilikan saham lintas akta antara ${ahuSummary.akta1Prose} dan ${ahuSummary.akta2Prose} pada ${companyName}`
      : `Perubahan kepemilikan saham pada ${companyName} sebagaimana tercatat dalam data AHU`;

    return `${deedContext} ${relatedPartyClause}${customNoteClause} sebagaimana diatur dalam Pasal 18 ayat (4) Undang-Undang Pajak Penghasilan. Keberadaan maupun indikasi hubungan istimewa tersebut menimbulkan risiko bahwa harga transaksi yang disepakati para pihak tidak terbentuk berdasarkan prinsip kewajaran dan kelaziman usaha sebagaimana transaksi antar pihak independen, sehingga diperlukan pengujian kewajaran nilai transaksi melalui kegiatan Penilaian untuk tujuan perpajakan per tanggal penilaian ${tanggalPenilaian}.`;
  };

  const ahuDocClause = ahuSummary
    ? ahuSummary.hasBothDeeds
      ? `, data perubahan susunan pemegang saham dari sistem Administrasi Hukum Umum (AHU) (${ahuSummary.akta1Prose} dan ${ahuSummary.akta2Prose})`
      : `, data susunan pemegang saham dari sistem Administrasi Hukum Umum (AHU)`
    : '';

  // Nomor (30): A. Informasi Transaksi (Informasi Awal — Murni Data Kasus Aktif, Tanpa Basis Pembanding Bagian V / Hasil Penilaian)
  const informasiTransaksiItems: LpnNumberedItem[] = [
    {
      num: 1,
      text: `Wajib Pajak ${taxpayerName} (NPWP ${taxpayerNpwp}) melakukan transaksi pengalihan saham sebanyak ${formatIdInt(sharesTransferred)} lembar (${ownershipPctStr}) dari total ${formatIdInt(totalShares)} lembar saham beredar${parValueClause} pada ${companyName} pada tanggal transaksi ${txDateStr}. ${buildAhuTransitionSentence()}`,
    },
    {
      num: 2,
      text: buildBagianIIItem2Text(),
    },
    {
      num: 3,
      text: `Pelaksanaan Penilaian dan pengujian kewajaran transaksi tersebut berpedoman pada Peraturan Menteri Keuangan Nomor 79 Tahun 2023 tentang Tata Cara Penilaian untuk Tujuan Perpajakan, khususnya Pasal 5 ayat (1) huruf ${jenisNilai.code} (${jenisNilai.officialText}) dan Pasal 5 ayat (2) huruf ${penggunaanHasil.code} (${penggunaanHasil.officialText}), Surat Edaran Direktur Jenderal Pajak Nomor SE-2/PJ/2026 tentang Petunjuk Pelaksanaan Penilaian untuk Tujuan Perpajakan (Penilaian Bisnis Kriteria II), Undang-Undang Nomor 7 Tahun 1983 tentang Pajak Penghasilan sebagaimana telah beberapa kali diubah terakhir dengan Undang-Undang Nomor 7 Tahun 2021 tentang Harmonisasi Peraturan Perpajakan (UU HPP), serta Undang-Undang tentang Ketentuan Umum dan Tata Cara Perpajakan (UU KUP).`,
    },
    {
      num: 4,
      text: `Sehubungan dengan status subjek pajak sebagai ${getTaxpayerCategoryLabel(project.metadata.taxpayerCategory)}, atas transaksi pengalihan saham tersebut berlaku perlakuan perpajakan bahwa ${statutoryTaxTreatmentText}.`,
    },
    {
      num: 5,
      text: `Pengujian kewajaran transaksi tersebut didukung oleh dokumen dan data awal yang relevan, antara lain Surat Perintah Penilaian Nomor ${nomorSppn} tanggal ${tanggalSppn}, SPT Tahunan PPh Badan beserta Transkrip Kutipan Elemen Laporan Keuangan (Lampiran 8A) ${companyName} ${histRange}${ahuDocClause}, profil kepemilikan dan data pengalihan saham pada basis data perpajakan, serta data makroekonomi SEKI Bank Indonesia, BPS, PHEI, dan parameter industri Aswath Damodaran Basis T-1 Tahun ${refYear}.`,
    },
  ];

  // Nomor (31): B. Informasi Wajib Pajak (Profil Subjek Penilaian)
  const unitKerjaFull = [admin.namaUnitKerja?.trim(), admin.kanwilDjp?.trim()]
    .filter(Boolean)
    .join(', ');
  const informasiWajibPajakRows: LpnKeyValueRow[] = [
    { label: 'Nama Wajib Pajak', value: taxpayerName },
    { label: 'NPWP', value: taxpayerNpwp },
    { label: 'Alamat Wajib Pajak', value: taxpayerAddress },
    {
      label: 'Status / Kategori Subjek Pajak',
      value: getTaxpayerCategoryLabel(project.metadata.taxpayerCategory),
    },
    {
      label: 'Unit Kerja / KPP Pelaksana',
      value: unitKerjaFull || '-',
    },
    {
      label: 'Tahun Pajak Pengujian',
      value: `Tahun Pajak ${valYear} (Data SPT Historis Basis T-1 s.d. ${lastSptYear})`,
    },
    {
      label: 'Hubungan dengan Objek Penilaian',
      value: `Pemegang / pihak yang mengalihkan ${formatIdInt(sharesTransferred)} lembar saham (${ownershipPctStr}) pada ${companyName}`,
    },
  ];

  // Nomor (32): C. Informasi Objek Penilaian (Profil Entitas, Struktur Modal, & Posisi Keuangan)
  const identitasObjekRows: LpnKeyValueRow[] = [
    { label: 'Nama Entitas Objek Penilaian', value: companyName },
    { label: 'Bentuk Badan Hukum', value: project.metadata.legalEntityType || 'PT Tertutup' },
    { label: 'NPWP Entitas', value: project.metadata.npwp?.trim() || '-' },
    { label: 'Alamat / Lokasi Entitas', value: companyAddress },
    {
      label: 'Klasifikasi Lapangan Usaha (KLU)',
      value: `${snapshot.macroBenchmark.klu.code} - ${snapshot.macroBenchmark.klu.name}`,
    },
    {
      label: 'Sektor Industri (SEKI BI / Damodaran)',
      value: `${sekiSectorName} / ${snapshot.macroBenchmark.damodaranSector}`,
    },
    {
      label: 'Kategori & Kondisi (SE-2/PJ/2026)',
      value: `${se2CategoryLabel}, ${se2ConditionLabel} (${se2Summary.selectedApproach})`,
    },
    { label: 'Tanggal Penilaian (Cut-Off Date)', value: tanggalPenilaian },
  ];

  const strukturSahamRows: LpnKeyValueRow[] = [
    {
      label: 'Jumlah Saham Beredar (100%)',
      value: `${formatIdInt(totalShares)} lembar`,
    },
    {
      label: 'Nilai Nominal per Lembar (Par Value)',
      value: `Rp${formatIdInt(project.metadata.parValuePerShare)}`,
    },
    {
      label: 'Total Modal Ditempatkan (Nominal)',
      value: `Rp${formatIdInt(parValueTotal)}`,
    },
    {
      label: 'Jumlah Saham Objek Penilaian',
      value: `${formatIdInt(sharesTransferred)} lembar`,
    },
    {
      label: 'Porsi & Sifat Kepemilikan',
      value: `${ownershipPctStr} (${controlStatusLabel})`,
    },
    {
      label: 'Dasar / Nilai Buku Perolehan',
      value: `Rp${formatIdInt(acqCostPerShare)}/lembar (Total Rp${formatIdInt(totalAcqCost)})`,
    },
  ];

  // Ringkasan posisi keuangan & kinerja historis (ambil maksimal 3 tahun terakhir yang tersedia di Tahap 1)
  const sortedMetrics = [...snapshot.historicalMetrics].sort((a, b) => a.year - b.year);
  const recentMetrics = sortedMetrics.slice(-3);
  const financialYears = recentMetrics.map((m) => m.year);
  const histByYear = new Map(project.stage1.historicalYears.map((h) => [h.year, h]));

  const financialRows: LpnFinancialSummaryRow[] =
    recentMetrics.length > 0
      ? [
          {
            label: 'Total Aset',
            values: recentMetrics.map((m) => formatIdSignedInt(m.totalAset)),
            isBold: true,
          },
          {
            label: 'Total Liabilitas',
            values: recentMetrics.map((m) => formatIdSignedInt(m.totalLiabilitas)),
          },
          {
            label: 'Total Ekuitas',
            values: recentMetrics.map((m) => formatIdSignedInt(m.totalEkuitas)),
            isBold: true,
          },
          {
            label: 'Pendapatan Usaha',
            values: recentMetrics.map((m) =>
              formatIdSignedInt(histByYear.get(m.year)?.incomeStatement.pendapatanUsaha ?? 0)
            ),
            isBold: true,
          },
          {
            label: 'Laba Usaha (EBIT)',
            values: recentMetrics.map((m) => formatIdSignedInt(m.ebit)),
          },
          {
            label: 'Laba Bersih Tahun Berjalan',
            values: recentMetrics.map((m) => formatIdSignedInt(m.labaBersih)),
            isBold: true,
          },
          {
            label: 'Net Profit Margin (NPM)',
            values: recentMetrics.map((m) => formatIdPct(m.netMarginPct, 2)),
          },
          {
            label: 'Return on Equity (ROE)',
            values: recentMetrics.map((m) => formatIdPct(m.roePct, 2)),
          },
          {
            label: 'Debt-to-Equity Ratio (DER)',
            values: recentMetrics.map((m) => `${formatIdDecimal(m.debtToEquity, 2)}x`),
          },
        ]
      : [];

  const latestMetric = recentMetrics[recentMetrics.length - 1];
  const latestRevenue = latestMetric
    ? histByYear.get(latestMetric.year)?.incomeStatement.pendapatanUsaha ?? 0
    : 0;
  const kondisiUsahaNote = latestMetric
    ? `Berdasarkan SPT Tahunan terakhir (Tahun Buku ${latestMetric.year}), ${companyName} membukukan Total Aset sebesar Rp${formatIdInt(latestMetric.totalAset)}, Total Ekuitas sebesar Rp${formatIdInt(latestMetric.totalEkuitas)}, Pendapatan Usaha sebesar Rp${formatIdInt(latestRevenue)}, dan Laba Bersih sebesar Rp${formatIdSignedInt(latestMetric.labaBersih)} (NPM ${formatIdPct(latestMetric.netMarginPct, 2)}, ROE ${formatIdPct(latestMetric.roePct, 2)}, DER ${formatIdDecimal(latestMetric.debtToEquity, 2)}x). Secara operasional entitas berstatus berjalan (going concern) dan diklasifikasikan pada ${se2CategoryLabel}, ${se2ConditionLabel}, sehingga dinilai menggunakan ${se2Summary.selectedApproach}.`
    : `Entitas objek penilaian (${companyName}) diklasifikasikan pada ${se2CategoryLabel}, ${se2ConditionLabel}, dengan pendekatan penilaian ${se2Summary.selectedApproach}.`;

  // ============================================================================
  // BAGIAN III. ANALISIS DATA (Nomor 33 s.d. 36 SE-2/PJ/2026)
  // Catatan: Tahap analisis data sebelum penentuan nilai wajar & tanpa hitungan PPh.
  // Gaya bahasa naratif mengalir alami tanpa pola label ber-titik dua bergaya AI.
  // ============================================================================
  const mb = snapshot.macroBenchmark;
  const vm = mb.valuationMacro;
  const macroRefYear = mb.macroReferenceYear || refYear;
  const klu = mb.klu;

  // --- III.A. Analisis Ekonomi Makro (Nomor 33) ---
  const macroIndicatorRows: LpnMacroIndicatorRow[] = [
    {
      indicator: `Pertumbuhan PDB Riil Nasional (Tahun ${macroRefYear})`,
      value: formatIdPct(vm.gdpGrowthNationalPct, 2),
      source: 'SEKI Bank Indonesia / BPS',
    },
    {
      indicator: `Pertumbuhan Sektor ${sekiSectorName}`,
      value: formatIdPct(vm.sectorGrowthPct, 2),
      source: 'SEKI Bank Indonesia (Tabel VII.2)',
    },
    {
      indicator: 'Tingkat Inflasi Indeks Harga Konsumen (IHK)',
      value: formatIdPct(vm.inflationPct, 2),
      source: 'Bank Indonesia / BPS',
    },
    {
      indicator: 'Nilai Tukar Rata-rata USD/IDR',
      value: `Rp${formatIdInt(vm.usdIdrAvg)}/USD`,
      source: 'Bank Indonesia (JISDOR / SEKI)',
    },
    {
      indicator: 'Suku Bunga Acuan (BI Rate)',
      value: formatIdPct(vm.biRatePct, 2),
      source: 'Bank Indonesia',
    },
    {
      indicator: 'Suku Bunga Kredit Modal Kerja (KMK) Bank Umum',
      value: formatIdPct(mb.sekiLendingRateKmkPct, 2),
      source: 'SEKI Bank Indonesia (Tabel I.26)',
    },
    {
      indicator: 'Suku Bunga Kredit Investasi (KI) Bank Umum',
      value: formatIdPct(mb.sekiLendingRateKiPct, 2),
      source: 'SEKI Bank Indonesia (Tabel I.26)',
    },
    {
      indicator: 'Imbal Hasil SBN Tenor 10 Tahun (Risk-Free Rate)',
      value: formatIdPct(vm.govtBond10YPct, 2),
      source: 'PHEI / IBPA / Kementerian Keuangan',
    },
  ];

  const inflationTone =
    vm.inflationPct <= 3.5
      ? 'berada dalam rentang terkendali sehingga menjaga daya beli masyarakat serta stabilitas struktur biaya operasional pelaku usaha'
      : vm.inflationPct <= 5.5
        ? 'menunjukkan tekanan harga yang moderat sehingga menuntut pengelolaan efisiensi biaya produksi dan penyesuaian harga jual secara cermat'
        : 'menunjukkan tekanan kenaikan harga yang cukup tinggi dan berpotensi menekan margin usaha apabila tidak diimbangi penyesuaian harga jual';

  const gdpTone =
    vm.gdpGrowthNationalPct >= 5.0
      ? 'mencerminkan ketahanan dan momentum ekspansi perekonomian nasional yang solid'
      : vm.gdpGrowthNationalPct >= 3.0
        ? 'mencerminkan pertumbuhan perekonomian nasional yang moderat dan cenderung stabil'
        : 'mencerminkan perlambatan aktivitas ekonomi nasional yang menuntut kehati-hatian dalam proyeksi pertumbuhan usaha';

  const ekonomiMakroParagraphs: string[] = [
    `Analisis ekonomi makro disusun dengan mengacu pada data tahun basis T-1 (Tahun ${macroRefYear}) sebagai landasan kondisi perekonomian terakhir yang telah terealisasi penuh sebelum tanggal penilaian ${tanggalPenilaian}. Pada Tahun ${macroRefYear}, perekonomian Indonesia mencatatkan pertumbuhan Produk Domestik Bruto (PDB) riil nasional sebesar ${formatIdPct(vm.gdpGrowthNationalPct, 2)} yang ${gdpTone}. Di sisi stabilitas harga, tingkat inflasi Indeks Harga Konsumen (IHK) tercatat sebesar ${formatIdPct(vm.inflationPct, 2)}, yang ${inflationTone}. Sementara itu, nilai tukar rata-rata rupiah terhadap dolar Amerika Serikat berada pada kisaran Rp${formatIdInt(vm.usdIdrAvg)} per USD yang menjadi referensi penting bagi entitas dengan keterkaitan rantai pasok, bahan baku, maupun pembiayaan lintas mata uang.`,
    `Dari sisi kebijakan moneter dan pasar keuangan, Bank Indonesia menetapkan suku bunga acuan (BI Rate) pada tingkat ${formatIdPct(vm.biRatePct, 2)} yang turut memengaruhi struktur biaya pendanaan perbankan domestik. Berdasarkan publikasi Statistik Ekonomi dan Keuangan Indonesia (SEKI) Bank Indonesia, rata-rata suku bunga Kredit Modal Kerja (KMK) Bank Umum berada pada tingkat ${formatIdPct(mb.sekiLendingRateKmkPct, 2)} dan suku bunga Kredit Investasi (KI) sebesar ${formatIdPct(mb.sekiLendingRateKiPct, 2)}. Tingkat suku bunga kredit tersebut menggambarkan biaya dana komersial yang dihadapi pelaku usaha dalam membiayai kebutuhan modal kerja maupun ekspansi aset produktif.`,
    `Pada instrumen pasar surat utang negara, imbal hasil Surat Berharga Negara (SBN) tenor 10 tahun tercatat sebesar ${formatIdPct(vm.govtBond10YPct, 2)} dengan peringkat kredit kedaulatan Indonesia pada level ${mb.sovereignRating}. Kombinasi pertumbuhan ekonomi nasional, tingkat inflasi, biaya kredit perbankan, dan imbal hasil instrumen bebas risiko tersebut membentuk kerangka ekspektasi tingkat pengembalian investasi yang disyaratkan oleh pelaku pasar pada tanggal penilaian serta menjadi rujukan objektif dalam mengevaluasi prospek kinerja ${companyName}.`,
  ];

  // --- III.B. Analisis Sektor Industri (Nomor 34) ---
  const sectorVsNational =
    vm.sectorGrowthPct > vm.gdpGrowthNationalPct + 0.3
      ? 'tumbuh lebih cepat dibandingkan rata-rata pertumbuhan PDB nasional'
      : vm.sectorGrowthPct < vm.gdpGrowthNationalPct - 0.3
        ? 'tumbuh lebih lambat dibandingkan rata-rata pertumbuhan PDB nasional'
        : 'bergerak sejalan dengan rata-rata pertumbuhan PDB nasional';

  const unleveredBetaVal =
    snapshot.costOfCapital.appliedUnleveredBeta ||
    snapshot.costOfCapital.damodaranUnleveredBeta ||
    mb.klu.unleveredBeta ||
    0.8;
  const betaRiskTone =
    unleveredBetaVal >= 1.1
      ? 'sensitivitas risiko sistematis yang relatif tinggi terhadap siklus perekonomian'
      : unleveredBetaVal >= 0.8
        ? 'sensitivitas risiko sistematis pada tingkat menengah terhadap fluktuasi perekonomian'
        : 'karakteristik usaha yang relatif defensif dengan sensitivitas risiko sistematis di bawah rata-rata pasar';

  const macroDriversText =
    klu.macroDrivers && klu.macroDrivers.length > 0
      ? klu.macroDrivers.slice(0, 3).join(', ')
      : 'permintaan domestik, dinamika biaya operasional, dan efisiensi rantai pasok';

  const sektorOverviewParagraphs: string[] = [
    `Berdasarkan data perpajakan dan klasifikasi kegiatan usaha, ${companyName} beroperasi pada Klasifikasi Lapangan Usaha (KLU) ${klu.code} (${klu.name}) yang terpetakan ke dalam sektor ${sekiSectorName} pada statistik PDB SEKI Bank Indonesia serta kelompok industri "${mb.damodaranSector}" pada basis data parameter pasar Aswath Damodaran. Pada Tahun ${macroRefYear}, sektor ${sekiSectorName} membukukan pertumbuhan riil sebesar ${formatIdPct(vm.sectorGrowthPct, 2)}, atau ${sectorVsNational}. Dengan tingkat unlevered beta industri sebesar ${formatIdDecimal(unleveredBetaVal, 2)}, sektor ini mencerminkan ${betaRiskTone}, dengan penggerak utama kinerja sektor dipengaruhi oleh ${macroDriversText}.`,
  ];

  // Deterministik Siklus Hidup Bisnis (SE-2/PJ/2026: rintisan, tumbuh, stabil, menurun)
  const latestMetricAll = sortedMetrics[sortedMetrics.length - 1];
  const revCagr = mb.companyRevenueCagrPct;
  let siklusStageName = 'tahap stabil (dewasa)';
  let siklusDetailClause =
    'pertumbuhan usaha yang moderat, operasional yang telah mapan, dan struktur pasar yang relatif terukur';

  if (sortedMetrics.length >= 2) {
    const negEbitCount = sortedMetrics.filter((m) => m.ebit < 0).length;
    if (revCagr !== null && revCagr < -3) {
      siklusStageName = 'tahap penurunan atau tekanan kontraksi';
      siklusDetailClause =
        'tren penurunan pendapatan historis yang menuntut penyesuaian struktur biaya serta pemulihan pangsa pasar';
    } else if (negEbitCount >= Math.ceil(sortedMetrics.length * 0.6) && (revCagr === null || revCagr > 10)) {
      siklusStageName = 'tahap rintisan atau ekspansi awal';
      siklusDetailClause =
        'kebutuhan investasi dan beban operasional awal yang masih tinggi relatif terhadap skala pendapatan berjalan';
    } else if (revCagr !== null && revCagr > Math.max(vm.sectorGrowthPct + 2, 7)) {
      siklusStageName = 'tahap pertumbuhan (growth)';
      siklusDetailClause =
        'laju peningkatan pendapatan yang melampaui rata-rata pertumbuhan sektor industri serta kebutuhan reinvestasi modal kerja untuk menopang ekspansi';
    } else {
      siklusStageName = 'tahap stabil (dewasa)';
      siklusDetailClause =
        'pola pendapatan yang relatif konsisten terhadap pertumbuhan industri, kapasitas operasional yang telah terbentuk, serta kemampuan menghasilkan arus kas operasional secara berkelanjutan';
    }
  } else if (latestMetricAll) {
    if (latestMetricAll.ebit < 0) {
      siklusStageName = 'tahap penyesuaian operasional';
      siklusDetailClause =
        'tekanan profitabilitas operasional pada tahun buku terakhir sehingga memerlukan evaluasi kesinambungan margin dan efisiensi biaya';
    }
  }

  const revCagrPhrase =
    revCagr !== null
      ? `dengan tingkat pertumbuhan majemuk tahunan (CAGR) pendapatan historis sebesar ${formatIdPct(revCagr, 2)} dibandingkan rata-rata pertumbuhan sektor sebesar ${formatIdPct(mb.avgSectorGrowthPct, 2)}`
      : `dengan pertumbuhan sektor industri acuan sebesar ${formatIdPct(vm.sectorGrowthPct, 2)} pada Tahun ${macroRefYear}`;

  const siklusHidupParagraph = `Ditinjau dari perspektif siklus hidup bisnis sesuai kriteria SE-2/PJ/2026, posisi usaha ${companyName} ${revCagrPhrase} mengindikasikan bahwa entitas berada pada ${siklusStageName}. Karakteristik pada fase ini tercermin dari ${siklusDetailClause}. Kondisi siklus hidup usaha tersebut sejalan dengan klasifikasi ${se2CategoryLabel} dan ${se2ConditionLabel} yang mencerminkan profil keberlanjutan operasi perusahaan pada tanggal penilaian.`;

  // Five Forces Porter — 2 paragraf analitis mengalir (tanpa daftar poin ber-titik dua)
  const fiveForcesParagraphs: string[] = [
    `Dari sudut pandang struktur persaingan industri berdasarkan kerangka Five Forces Porter, intensitas persaingan antar pelaku usaha sejenis pada sektor ${sekiSectorName} berlangsung cukup kompetitif mengingat kehadiran pelaku usaha domestik dengan rentang skala yang beragam serta tuntutan efisiensi harga dan kualitas layanan. Hambatan masuk bagi pendatang baru umumnya dipengaruhi oleh kebutuhan permodalan awal, pemenuhan perizinan berusaha, penguasaan jaringan distribusi, serta reputasi operasional yang telah dibangun oleh pelaku eksisting. Di samping itu, ancaman produk atau jasa substitusi tetap perlu diantisipasi seiring perkembangan teknologi, perubahan preferensi konsumen, serta munculnya model bisnis alternatif yang menawarkan efisiensi biaya maupun kemudahan akses.`,
    `Pada sisi rantai pasok dan pasar, daya tawar pemasok dipengaruhi oleh tingkat ketergantungan entitas terhadap ketersediaan bahan baku, komoditas, atau tenaga kerja khusus serta fluktuasi harga input yang dipengaruhi inflasi dan kurs valuta asing. Sementara itu, daya tawar pembeli cenderung meningkat apabila pelanggan memiliki banyak alternatif pemasok dengan biaya perpindahan yang rendah dan transparansi harga yang tinggi. Kemampuan ${companyName} dalam menjaga diferensiasi layanan, ketepatan pengiriman, serta hubungan komersial jangka panjang menjadi faktor penentu dalam mempertahankan pangsa pasar dan stabilitas margin usaha.`,
  ];

  // SWOT — 2 paragraf analitis mengalir (tanpa daftar poin ber-titik dua)
  const gmRange = klu.typicalGrossMarginRange;
  const gmPosPhrase =
    mb.grossMarginPosition === 'di_atas_sektor'
      ? `berada di atas rentang tipikal sektor (${formatIdPct(gmRange[0], 1)}–${formatIdPct(gmRange[1], 1)}), yang menunjukkan keunggulan efisiensi biaya pokok atau daya penetapan harga yang baik`
      : mb.grossMarginPosition === 'di_bawah_sektor'
        ? `berada di bawah rentang tipikal sektor (${formatIdPct(gmRange[0], 1)}–${formatIdPct(gmRange[1], 1)}), yang mencerminkan ruang perbaikan pada efisiensi biaya pokok maupun struktur harga jual`
        : `berada dalam rentang tipikal sektor (${formatIdPct(gmRange[0], 1)}–${formatIdPct(gmRange[1], 1)}), yang mencerminkan struktur biaya pokok yang kompetitif dan sejalan dengan rata-rata industri`;

  const leverageSwotPhrase = latestMetricAll
    ? latestMetricAll.debtToEquity <= 1.0
      ? `struktur permodalan yang konservatif dengan rasio utang terhadap ekuitas sebesar ${formatIdDecimal(latestMetricAll.debtToEquity, 2)}x sehingga memberikan ruang fleksibilitas keuangan yang memadai`
      : latestMetricAll.debtToEquity <= 2.5
        ? `struktur permodalan yang memanfaatkan pembiayaan utang secara terukur dengan rasio utang terhadap ekuitas sebesar ${formatIdDecimal(latestMetricAll.debtToEquity, 2)}x`
        : `tingkat ketergantungan pembiayaan eksternal yang cukup tinggi dengan rasio utang terhadap ekuitas sebesar ${formatIdDecimal(latestMetricAll.debtToEquity, 2)}x sehingga meningkatkan sensitivitas terhadap beban bunga`
    : 'kebutuhan penguatan kapasitas permodalan internal guna menopang operasional jangka panjang';

  const swotParagraphs: string[] = [
    `Evaluasi kondisi internal berdasarkan kerangka SWOT menunjukkan bahwa kekuatan utama ${companyName} bertumpu pada kesinambungan operasional pada sektor ${klu.name}, basis aset dan pelanggan yang telah terbentuk, serta ${leverageSwotPhrase}. Rata-rata margin laba kotor historis entitas tercatat sebesar ${formatIdPct(mb.avgCompanyGrossMarginPct, 2)}, yang ${gmPosPhrase}. Di sisi lain, keterbatasan internal yang perlu dicermati mencakup skala usaha sebagai entitas non-publik dengan akses pendanaan pasar modal yang lebih terbatas dibandingkan perusahaan tercatat, serta kebutuhan pengelolaan efisiensi beban usaha dan modal kerja agar profitabilitas tetap terjaga di tengah fluktuasi permintaan.`,
    `Dari faktor eksternal, peluang pengembangan usaha terbuka melalui proyeksi pertumbuhan ekonomi nasional sebesar ${formatIdPct(vm.gdpGrowthNationalPct, 2)} dan ekspansi sektor ${sekiSectorName} sebesar ${formatIdPct(vm.sectorGrowthPct, 2)}, yang mendukung peningkatan volume permintaan serta optimalisasi kapasitas usaha. Sebaliknya, ancaman eksternal yang dihadapi entitas meliputi potensi kenaikan biaya pendanaan mengikuti pergerakan suku bunga kredit perbankan, tekanan inflasi biaya input dan nilai tukar, dinamika perubahan regulasi sektoral, serta ketatnya persaingan harga antar pelaku industri sejenis.`,
  ];

  // Tabel Ringkasan Sektor Industri & Siklus Hidup Bisnis (Butir 1)
  const hasSectorContext = Boolean((klu.code || '').trim() || (sekiSectorName || '').trim());
  const siklusStageTitle = siklusStageName
    ? `${siklusStageName.charAt(0).toUpperCase()}${siklusStageName.slice(1)}`
    : '-';
  const betaToneShort =
    unleveredBetaVal >= 1.1
      ? 'Sensitivitas Tinggi'
      : unleveredBetaVal >= 0.8
        ? 'Sensitivitas Menengah'
        : 'Relatif Defensif';

  const sectorSummaryRows: LpnKeyValueRow[] = hasSectorContext
    ? [
        {
          label: 'Klasifikasi Lapangan Usaha (KLU)',
          value: `${klu.code} - ${klu.name}`,
        },
        {
          label: 'Sektor PDB SEKI Bank Indonesia',
          value: sekiSectorName,
        },
        {
          label: 'Kelompok Industri (Aswath Damodaran)',
          value: mb.damodaranSector,
        },
        {
          label: `Pertumbuhan Riil Sektor vs PDB Nasional (Basis T-1 ${macroRefYear})`,
          value: `Sektor ${formatIdPct(vm.sectorGrowthPct, 2)} vs PDB Nasional ${formatIdPct(vm.gdpGrowthNationalPct, 2)}`,
        },
        {
          label: 'Unlevered Beta Industri (Risiko Sistematis)',
          value: `${formatIdDecimal(unleveredBetaVal, 2)} (${betaToneShort})`,
        },
        ...(revCagr !== null
          ? [
              {
                label: 'CAGR Pendapatan Historis Entitas vs Pertumbuhan Sektor',
                value: `${formatIdPct(revCagr, 2)} vs rata-rata sektor ${formatIdPct(mb.avgSectorGrowthPct, 2)}`,
              },
            ]
          : []),
        {
          label: 'Siklus Hidup Bisnis & Klasifikasi SE-2/PJ/2026',
          value: `${siklusStageTitle} (${se2CategoryLabel}, ${se2ConditionLabel})`,
        },
      ]
    : [];

  // Matriks 5 Kekuatan Persaingan Industri / Five Forces Porter (Butir 2)
  const rivalryIntensity =
    vm.sectorGrowthPct < 3.0 || mb.grossMarginPosition === 'di_bawah_sektor'
      ? 'Tinggi'
      : 'Menengah hingga Tinggi';
  const newEntrantIntensity = unleveredBetaVal >= 1.1 ? 'Menengah hingga Tinggi' : 'Menengah';
  const supplierIntensity =
    vm.inflationPct >= 4.0 || mb.grossMarginPosition === 'di_bawah_sektor'
      ? 'Menengah hingga Tinggi'
      : 'Menengah';
  const buyerIntensity =
    mb.grossMarginPosition === 'di_bawah_sektor' ? 'Menengah hingga Tinggi' : 'Menengah';

  const fiveForcesRows: LpnFiveForcesRow[] = hasSectorContext
    ? [
        {
          aspect: 'Persaingan Antar Pelaku Usaha Sejenis',
          intensity: rivalryIntensity,
          keyFactorsAndImplication: `Pelaku usaha domestik dengan rentang skala beragam pada sektor ${sekiSectorName} mendorong kompetisi harga dan kualitas layanan. ${companyName} perlu menjaga efisiensi operasional dan diferensiasi untuk mempertahankan pangsa pasar serta margin usaha.`,
        },
        {
          aspect: 'Ancaman Pendatang Baru',
          intensity: newEntrantIntensity,
          keyFactorsAndImplication: `Hambatan masuk dipengaruhi oleh kebutuhan permodalan awal, pemenuhan perizinan berusaha, penguasaan jaringan distribusi, dan reputasi operasional yang telah dibangun oleh pelaku eksisting di sektor ${sekiSectorName}.`,
        },
        {
          aspect: 'Ancaman Produk/Jasa Substitusi',
          intensity: 'Menengah',
          keyFactorsAndImplication: `Perkembangan teknologi, perubahan preferensi pelanggan, serta munculnya model bisnis alternatif yang menawarkan efisiensi biaya dan kemudahan akses menuntut adaptasi layanan secara berkelanjutan.`,
        },
        {
          aspect: 'Daya Tawar Pemasok',
          intensity: supplierIntensity,
          keyFactorsAndImplication: `Dipengaruhi tingkat ketergantungan terhadap pasokan bahan baku, komoditas, atau tenaga kerja khusus serta tekanan harga input akibat inflasi (${formatIdPct(vm.inflationPct, 2)}) dan fluktuasi kurs valuta asing.`,
        },
        {
          aspect: 'Daya Tawar Pembeli',
          intensity: buyerIntensity,
          keyFactorsAndImplication: `Cenderung meningkat apabila pelanggan memiliki banyak alternatif pemasok dengan biaya perpindahan rendah dan transparansi harga tinggi. Ketepatan pengiriman serta relasi komersial jangka panjang menjadi kunci retensi pelanggan.`,
        },
      ]
    : [];

  // Matriks Kuadran 2x2 SWOT (Butir 3)
  const swotStrengths: string[] = [];
  const swotWeaknesses: string[] = [];
  const swotOpportunities: string[] = [];
  const swotThreats: string[] = [];

  if (hasSectorContext) {
    swotStrengths.push(
      `Kesinambungan operasional pada sektor ${klu.name} dengan basis aset dan pelanggan yang telah terbentuk.`
    );
    if (latestMetricAll) {
      if (latestMetricAll.debtToEquity <= 1.0) {
        swotStrengths.push(
          `Struktur permodalan konservatif dengan rasio utang terhadap ekuitas (DER) sebesar ${formatIdDecimal(latestMetricAll.debtToEquity, 2)}x sehingga fleksibilitas keuangan terjaga.`
        );
      } else if (latestMetricAll.debtToEquity <= 2.5) {
        swotStrengths.push(
          `Pemanfaatan pembiayaan utang yang terukur dengan rasio utang terhadap ekuitas (DER) sebesar ${formatIdDecimal(latestMetricAll.debtToEquity, 2)}x.`
        );
      } else {
        swotWeaknesses.push(
          `Ketergantungan pembiayaan eksternal cukup tinggi dengan rasio utang terhadap ekuitas (DER) sebesar ${formatIdDecimal(latestMetricAll.debtToEquity, 2)}x sehingga sensitif terhadap beban bunga.`
        );
      }
    }
    if (mb.grossMarginPosition === 'di_atas_sektor') {
      swotStrengths.push(
        `Rata-rata margin laba kotor historis sebesar ${formatIdPct(mb.avgCompanyGrossMarginPct, 2)} berada di atas rentang tipikal sektor (${formatIdPct(gmRange[0], 1)} s.d. ${formatIdPct(gmRange[1], 1)}).`
      );
    } else if (mb.grossMarginPosition === 'dalam_rentang') {
      swotStrengths.push(
        `Rata-rata margin laba kotor historis sebesar ${formatIdPct(mb.avgCompanyGrossMarginPct, 2)} kompetitif dalam rentang tipikal sektor (${formatIdPct(gmRange[0], 1)} s.d. ${formatIdPct(gmRange[1], 1)}).`
      );
    } else {
      swotWeaknesses.push(
        `Rata-rata margin laba kotor historis sebesar ${formatIdPct(mb.avgCompanyGrossMarginPct, 2)} berada di bawah rentang tipikal sektor (${formatIdPct(gmRange[0], 1)} s.d. ${formatIdPct(gmRange[1], 1)}), menuntut perbaikan efisiensi biaya pokok.`
      );
    }
    if (revCagr !== null && revCagr >= mb.avgSectorGrowthPct) {
      swotStrengths.push(
        `Laju pertumbuhan pendapatan historis (CAGR ${formatIdPct(revCagr, 2)}) mampu mengimbangi atau melampaui rata-rata pertumbuhan sektor (${formatIdPct(mb.avgSectorGrowthPct, 2)}).`
      );
    }

    swotWeaknesses.push(
      `Status sebagai entitas non-publik (${project.metadata.legalEntityType || 'PT Tertutup'}) dengan akses pendanaan pasar modal yang lebih terbatas dibandingkan perusahaan tercatat.`
    );
    swotWeaknesses.push(
      `Kebutuhan pengendalian efisiensi beban usaha dan perputaran modal kerja agar profitabilitas tetap stabil saat permintaan berfluktuasi.`
    );

    swotOpportunities.push(
      `Proyeksi pertumbuhan ekonomi nasional sebesar ${formatIdPct(vm.gdpGrowthNationalPct, 2)} dan ekspansi sektor ${sekiSectorName} sebesar ${formatIdPct(vm.sectorGrowthPct, 2)} pada Basis T-1 Tahun ${macroRefYear}.`
    );
    swotOpportunities.push(
      `Optimalisasi kapasitas usaha dan perluasan pangsa pasar yang ditopang penggerak utama sektor (${macroDriversText}).`
    );
    swotOpportunities.push(
      `Peningkatan efisiensi rantai pasok serta layanan pelanggan untuk memperluas volume penjualan dan kualitas margin.`
    );

    swotThreats.push(
      `Potensi kenaikan biaya pendanaan mengikuti pergerakan suku bunga kredit perbankan dan suku bunga acuan (${formatIdPct(vm.biRatePct, 2)}).`
    );
    swotThreats.push(
      `Tekanan inflasi biaya input (${formatIdPct(vm.inflationPct, 2)}) serta fluktuasi kurs valuta asing terhadap struktur beban pokok.`
    );
    swotThreats.push(
      `Dinamika perubahan regulasi sektoral dan ketatnya persaingan harga antar pelaku industri sejenis.`
    );
  }

  const swotMatrix: LpnSwotMatrix | null = hasSectorContext
    ? {
        strengths: swotStrengths,
        weaknesses: swotWeaknesses,
        opportunities: swotOpportunities,
        threats: swotThreats,
      }
    : null;

  // --- III.C. Analisis Objek Penilaian (Nomor 35) ---
  // Gunakan maksimal 5 tahun historis terakhir yang tersedia pada Tahap 1
  const analysisMetrics = sortedMetrics.slice(-5);
  const ratioYears = analysisMetrics.map((m) => m.year);

  const safeRatioX = (num: number, den: number): string => {
    if (!Number.isFinite(num) || !Number.isFinite(den) || Math.abs(den) < 1e-6) return '-';
    return `${formatIdDecimal(num / den, 2)}x`;
  };
  const safeRatioPct = (num: number, den: number): string => {
    if (!Number.isFinite(num) || !Number.isFinite(den) || Math.abs(den) < 1e-6) return '-';
    return formatIdPct((num / den) * 100, 2);
  };

  const ratioRows: LpnRatioRow[] =
    analysisMetrics.length > 0
      ? [
          { label: 'Rasio Likuiditas', values: [], isSectionHeader: true },
          {
            label: 'Current Ratio (Aset Lancar / Liabilitas Jangka Pendek)',
            values: analysisMetrics.map((m) =>
              safeRatioX(m.totalAsetLancar, m.totalLiabilitasPendek)
            ),
          },
          {
            label: 'Cash Ratio (Kas & Setara Kas / Liabilitas Jangka Pendek)',
            values: analysisMetrics.map((m) => {
              const bs = histByYear.get(m.year)?.balanceSheet;
              return safeRatioX(bs?.kasDanSetaraKas ?? 0, m.totalLiabilitasPendek);
            }),
          },
          { label: 'Rasio Solvabilitas', values: [], isSectionHeader: true },
          {
            label: 'Debt to Equity Ratio / DER (Total Liabilitas / Total Ekuitas)',
            values: analysisMetrics.map((m) => safeRatioX(m.totalLiabilitas, m.totalEkuitas)),
            isBold: true,
          },
          {
            label: 'Debt to Asset Ratio / DAR (Total Liabilitas / Total Aset)',
            values: analysisMetrics.map((m) => safeRatioPct(m.totalLiabilitas, m.totalAset)),
          },
          { label: 'Rasio Profitabilitas', values: [], isSectionHeader: true },
          {
            label: 'Gross Profit Margin (GPM)',
            values: analysisMetrics.map((m) => formatIdPct(m.grossMarginPct, 2)),
          },
          {
            label: 'Operating Profit Margin (OPM / EBIT Margin)',
            values: analysisMetrics.map((m) => {
              const rev = histByYear.get(m.year)?.incomeStatement.pendapatanUsaha ?? 0;
              return safeRatioPct(m.ebit, rev);
            }),
          },
          {
            label: 'Net Profit Margin (NPM)',
            values: analysisMetrics.map((m) => formatIdPct(m.netMarginPct, 2)),
            isBold: true,
          },
          {
            label: 'Return on Assets (ROA)',
            values: analysisMetrics.map((m) => formatIdPct(m.roaPct, 2)),
          },
          {
            label: 'Return on Equity (ROE)',
            values: analysisMetrics.map((m) => formatIdPct(m.roePct, 2)),
            isBold: true,
          },
          { label: 'Rasio Aktivitas dan Efisiensi Operasional', values: [], isSectionHeader: true },
          {
            label: 'Total Asset Turnover / TATO (Pendapatan / Total Aset)',
            values: analysisMetrics.map((m) => {
              const rev = histByYear.get(m.year)?.incomeStatement.pendapatanUsaha ?? 0;
              return safeRatioX(rev, m.totalAset);
            }),
          },
          {
            label: 'Fixed Asset Turnover (Pendapatan / Aset Tetap Neto)',
            values: analysisMetrics.map((m) => {
              const rec = histByYear.get(m.year);
              return safeRatioX(
                rec?.incomeStatement.pendapatanUsaha ?? 0,
                rec?.balanceSheet.asetTetapNeto ?? 0
              );
            }),
          },
        ]
      : [];

  const performanceParagraphs: string[] = [];
  const ratioInterpretationParagraphs: string[] = [];

  if (analysisMetrics.length > 0) {
    const firstM = analysisMetrics[0];
    const lastM = analysisMetrics[analysisMetrics.length - 1];
    const firstRec = histByYear.get(firstM.year);
    const lastRec = histByYear.get(lastM.year);
    const firstRev = firstRec?.incomeStatement.pendapatanUsaha ?? 0;
    const lastRev = lastRec?.incomeStatement.pendapatanUsaha ?? 0;
    const lastCogs = lastRec?.incomeStatement.bebanPokokPenjualan ?? 0;
    const lastOpex = lastRec?.incomeStatement.bebanUsaha ?? 0;
    const lastAsetLancarShare =
      lastM.totalAset > 0 ? (lastM.totalAsetLancar / lastM.totalAset) * 100 : 0;
    const lastEquityShare =
      lastM.totalAset > 0 ? (lastM.totalEkuitas / lastM.totalAset) * 100 : 0;

    if (analysisMetrics.length >= 2) {
      const revDirection =
        lastRev > firstRev
          ? 'menunjukkan tren peningkatan'
          : lastRev < firstRev
            ? 'mengalami penurunan'
            : 'relatif stabil';
      const niDirection =
        lastM.labaBersih > firstM.labaBersih
          ? 'mengalami peningkatan'
          : lastM.labaBersih < firstM.labaBersih
            ? 'mengalami penurunan'
            : 'relatif stabil';
      performanceParagraphs.push(
        `Analisis kinerja keuangan historis ${companyName} didasarkan pada laporan keuangan SPT Tahunan (Lampiran 8A) untuk periode Tahun Buku ${firstM.year} sampai dengan Tahun Buku ${lastM.year}. Selama periode pengamatan tersebut, pendapatan usaha ${revDirection} dari sebesar Rp${formatIdInt(firstRev)} pada Tahun ${firstM.year} menjadi Rp${formatIdInt(lastRev)} pada Tahun ${lastM.year}. Pada Tahun Buku ${lastM.year}, beban pokok penjualan tercatat sebesar Rp${formatIdInt(lastCogs)} dan beban usaha sebesar Rp${formatIdInt(lastOpex)}, sehingga menghasilkan laba usaha (EBIT) sebesar Rp${formatIdSignedInt(lastM.ebit)} dan laba bersih tahun berjalan sebesar Rp${formatIdSignedInt(lastM.labaBersih)}, yang secara historis ${niDirection} dibandingkan capaian Tahun ${firstM.year} sebesar Rp${formatIdSignedInt(firstM.labaBersih)}.`
      );
    } else {
      performanceParagraphs.push(
        `Analisis kinerja keuangan historis ${companyName} didasarkan pada laporan keuangan SPT Tahunan (Lampiran 8A) Tahun Buku ${lastM.year}. Pada periode tersebut, entitas membukukan pendapatan usaha sebesar Rp${formatIdInt(lastRev)} dengan beban pokok penjualan sebesar Rp${formatIdInt(lastCogs)} dan beban usaha sebesar Rp${formatIdInt(lastOpex)}, sehingga menghasilkan laba usaha (EBIT) sebesar Rp${formatIdSignedInt(lastM.ebit)} dan laba bersih tahun berjalan sebesar Rp${formatIdSignedInt(lastM.labaBersih)}.`
      );
    }

    performanceParagraphs.push(
      `Ditinjau dari posisi neraca pada akhir Tahun Buku ${lastM.year}, total aset ${companyName} tercatat sebesar Rp${formatIdInt(lastM.totalAset)}, yang terdiri atas aset lancar sebesar Rp${formatIdInt(lastM.totalAsetLancar)} (${formatIdPct(lastAsetLancarShare, 1)} dari total aset) dan aset tidak lancar sebesar Rp${formatIdInt(lastM.totalAsetTidakLancar)}. Sumber pendanaan aset tersebut berasal dari total liabilitas sebesar Rp${formatIdInt(lastM.totalLiabilitas)} dan total ekuitas sebesar Rp${formatIdInt(lastM.totalEkuitas)} (${formatIdPct(lastEquityShare, 1)} dari total aset). Ringkasan perkembangan rasio keuangan utama entitas disajikan pada tabel berikut.`
    );

    const lastDarPct = lastM.totalAset > 0 ? (lastM.totalLiabilitas / lastM.totalAset) * 100 : 0;
    const lastOpmPct = lastRev > 0 ? (lastM.ebit / lastRev) * 100 : 0;
    const lastTato = lastM.totalAset > 0 ? lastRev / lastM.totalAset : 0;

    const liquidityAssessment =
      lastM.totalLiabilitasPendek <= 0
        ? 'tidak menunjukkan tekanan kewajiban lancar yang signifikan karena liabilitas jangka pendek tercatat sangat rendah atau nihil'
        : lastM.currentRatio >= 1.5
          ? `menunjukkan kemampuan pemenuhan kewajiban jangka pendek yang memadai dengan Current Ratio sebesar ${formatIdDecimal(lastM.currentRatio, 2)}x pada Tahun ${lastM.year}`
          : lastM.currentRatio >= 1.0
            ? `menunjukkan kondisi likuiditas yang terjaga secara moderat dengan Current Ratio sebesar ${formatIdDecimal(lastM.currentRatio, 2)}x pada Tahun ${lastM.year}`
            : `memerlukan perhatian khusus terhadap pengelolaan modal kerja karena Current Ratio tercatat sebesar ${formatIdDecimal(lastM.currentRatio, 2)}x atau di bawah batas 1,00x pada Tahun ${lastM.year}`;

    const solvencyAssessment =
      lastM.totalEkuitas <= 0
        ? 'menunjukkan tekanan struktur permodalan karena posisi ekuitas tercatat negatif atau nihil sehingga sebagian besar aset dibiayai melalui kewajiban'
        : lastM.debtToEquity <= 1.0
          ? `menunjukkan struktur pendanaan yang konservatif dengan Debt to Equity Ratio (DER) sebesar ${formatIdDecimal(lastM.debtToEquity, 2)}x dan Debt to Asset Ratio (DAR) sebesar ${formatIdPct(lastDarPct, 2)}, di mana porsi ekuitas lebih dominan dibandingkan liabilitas`
          : lastM.debtToEquity <= 2.5
            ? `menunjukkan struktur pendanaan yang seimbang dengan DER sebesar ${formatIdDecimal(lastM.debtToEquity, 2)}x dan DAR sebesar ${formatIdPct(lastDarPct, 2)}`
            : `menunjukkan tingkat leverage yang relatif tinggi dengan DER sebesar ${formatIdDecimal(lastM.debtToEquity, 2)}x dan DAR sebesar ${formatIdPct(lastDarPct, 2)}, sehingga manajemen perlu menjaga arus kas operasional guna memenuhi kewajiban secara tepat waktu`;

    const profitabilityAssessment =
      lastM.labaBersih > 0
        ? `mencatatkan kinerja profitabilitas positif pada Tahun ${lastM.year} dengan Gross Profit Margin sebesar ${formatIdPct(lastM.grossMarginPct, 2)}, Operating Profit Margin sebesar ${formatIdPct(lastOpmPct, 2)}, dan Net Profit Margin sebesar ${formatIdPct(lastM.netMarginPct, 2)}, serta tingkat pengembalian aset (ROA) sebesar ${formatIdPct(lastM.roaPct, 2)} dan pengembalian ekuitas (ROE) sebesar ${formatIdPct(lastM.roePct, 2)}`
        : `menghadapi tekanan profitabilitas pada Tahun ${lastM.year} dengan Gross Profit Margin sebesar ${formatIdPct(lastM.grossMarginPct, 2)}, Operating Profit Margin sebesar ${formatIdPct(lastOpmPct, 2)}, dan Net Profit Margin sebesar ${formatIdPct(lastM.netMarginPct, 2)}, sehingga efisiensi beban usaha menjadi faktor kunci dalam memulihkan imbal hasil bagi pemegang saham`;

    ratioInterpretationParagraphs.push(
      `Berdasarkan hasil perhitungan rasio keuangan tersebut, aspek likuiditas ${companyName} ${liquidityAssessment}. Dari sisi solvabilitas, posisi keuangan entitas ${solvencyAssessment}. Profil likuiditas dan solvabilitas ini memberikan gambaran mengenai ketahanan keuangan jangka pendek maupun risiko struktur modal perusahaan sebelum dilakukan pemodelan proyeksi dan penilaian.`
    );
    ratioInterpretationParagraphs.push(
      `Pada aspek profitabilitas dan efisiensi operasional, ${companyName} ${profitabilityAssessment}. Tingkat efektivitas pemanfaatan aset tercermin dari rasio Total Asset Turnover (TATO) sebesar ${formatIdDecimal(lastTato, 2)}x pada Tahun ${lastM.year}, yang menggambarkan kemampuan seluruh sumber daya aset perusahaan dalam menghasilkan pendapatan usaha. Keseluruhan dinamika rasio historis tersebut menjadi dasar objektif untuk menilai kewajaran asumsi operasional pada tahapan penilaian selanjutnya.`
    );
  } else {
    performanceParagraphs.push(
      `Data laporan keuangan historis Lampiran 8A SPT Tahunan ${companyName} belum tersedia pada lembar kerja Tahap 1, sehingga analisis tren pendapatan, struktur biaya, neraca, serta perhitungan rasio likuiditas, solvabilitas, profitabilitas, dan aktivitas akan dimutakhirkan secara otomatis setelah data keuangan historis diinput.`
    );
  }

  // --- III.D. Analisis Lainnya (Nomor 36) ---
  // Kualitatif murni — tanpa angka persentase DLOC/DLOM, tanpa kesimpulan nilai wajar, tanpa PPh
  const legalType = project.metadata.legalEntityType || 'PT Tertutup';
  const isPublicEntity = legalType === 'PT Tbk';

  const marketabilityParagraph = isPublicEntity
    ? `Ditinjau dari karakteristik badan hukum, ${companyName} berbentuk ${legalType} sehingga sahamnya memiliki mekanisme perdagangan dan keterbukaan informasi yang lebih terstandar dibandingkan perusahaan tertutup. Meskipun demikian, dalam analisis objek penilaian tetap dipertimbangkan tingkat keaktifan perdagangan, volume transaksi pasar, serta keterbatasan likuiditas apabila porsi saham yang dialihkan tidak diperdagangkan secara aktif pada pasar reguler.`
    : `Ditinjau dari status badan hukum dan karakteristik pasar modal, ${companyName} merupakan entitas berbentuk ${legalType} (perusahaan tertutup/non-publik) yang sahamnya tidak diperdagangkan secara terbuka di bursa efek. Ketiadaan pasar perdagangan yang likuid, adanya pembatasan pengalihan saham dalam anggaran dasar perseroan, serta kebutuhan waktu dan biaya transaksi yang lebih besar dalam mencari pembeli potensial mengakibatkan tingkat keterjualan (marketability) saham entitas ini lebih rendah dibandingkan saham perusahaan terbuka yang sebanding. Karakteristik keterbatasan likuiditas tersebut merupakan faktor kualitatif penting yang perlu diperhatikan pada tahap penilaian.`;

  const controlNarrativeClause =
    ownershipPct > 50
      ? `menempatkan pemegang saham pada posisi kepemilikan mayoritas atau pengendali. Posisi pengendali memberikan kewenangan dominan dalam pengambilan keputusan strategis perusahaan, termasuk penentuan arah usaha, pengangkatan manajemen, kebijakan investasi, dan penetapan pembagian dividen`
      : ownershipPct === 50
        ? `menempatkan pemegang saham pada posisi kepemilikan bersama secara berimbang. Kondisi ini memerlukan kesepakatan dengan pemegang saham lainnya dalam penetapan keputusan strategis, kebijakan operasional, serta kebijakan distribusi laba perusahaan`
        : `menempatkan pemegang saham pada posisi kepemilikan minoritas atau non-pengendali. Pemegang saham non-pengendali memiliki keterbatasan hak suara dalam menentukan kebijakan strategis, pengelolaan operasional sehari-hari, struktur permodalan, maupun kebijakan pembagian dividen perusahaan`;

  const ownershipParagraph = (() => {
    const baseSentence = `Dari sisi struktur kepemilikan, objek penilaian mencakup ${formatIdInt(sharesTransferred)} lembar saham atau sebesar ${ownershipPctStr} dari seluruh ${formatIdInt(totalShares)} lembar saham beredar pada ${companyName}, yang secara kualitatif ${controlNarrativeClause}.`;

    if (!ahuSummary) {
      return `${baseSentence} Karakteristik hak kendali atas porsi saham yang dinilai tersebut menjadi pertimbangan mendasar dalam menyelaraskan basis nilai yang digunakan pada proses penilaian di Bab IV.`;
    }

    const activeCount = ahuSummary.postChangeShareholders.length;
    const topSh = ahuSummary.topPostShareholder;
    const topPctNum = topSh
      ? ahuSummary.totals.hasDataAkta2
        ? topSh.pct2
        : topSh.pct1
      : 0;
    const topPctText = topPctNum > 0 ? formatAhuPctDisplay(topPctNum) : '';

    const concentrationSentence =
      activeCount > 0 && topSh && topPctText
        ? ahuSummary.isControllingShareholderPresent
          ? `Struktur permodalan entitas tergolong terkonsentrasi pada ${activeCount} pemegang saham dengan porsi kepemilikan terbesar dipegang oleh ${topSh.name} sebesar ${topPctText}, sehingga kendali atas keputusan strategis perseroan berada di tangan pemegang saham mayoritas.`
          : `Struktur permodalan entitas tersebar pada ${activeCount} pemegang saham dengan porsi terbesar sebesar ${topPctText} atas nama ${topSh.name}, sehingga tidak terdapat satu pemegang saham tunggal yang menguasai hak suara mayoritas mutlak secara terpisah.`
        : '';

    const affiliationPatternSentence = (() => {
      const basisPhrase = ahuSummary.relatedPartyPhrase;
      const addressSignal = ahuSummary.hasSharedAddressIndication
        ? ' termasuk kesamaan domisili di antara sebagian pemegang saham yang memperkuat sifat kepemilikan tertutup dalam lingkup terbatas'
        : '';
      return `Selain aspek hak suara individual, pola keterkaitan antar pemegang saham yang berpotensi membentuk hubungan istimewa melalui ${basisPhrase}${addressSignal} berimplikasi pada tata kelola perseroan tertutup, keterbatasan peredaran saham di luar lingkaran pihak terafiliasi, serta perlunya kehati-hatian dalam menyelaraskan karakteristik kendali dan likuiditas saham pada proses penilaian di Bab IV.`;
    })();

    const beneficialOwnerSentence = (() => {
      const boList = ahuSummary.ahuMetadata?.beneficialOwners;
      if (!boList || boList.length === 0) return '';
      const boNames = boList
        .slice(0, 3)
        .map((bo) =>
          bo.hubunganBo ? `${bo.namaLengkap} (${bo.hubunganBo})` : bo.namaLengkap
        )
        .join(', ');
      return `Di samping susunan pemegang saham formal, catatan sistem Administrasi Hukum Umum juga memuat data pemilik manfaat atas nama ${boNames}, yang memberikan gambaran tambahan mengenai pihak pengendali akhir dalam struktur kepemilikan perseroan.`;
    })();

    return [
      baseSentence,
      concentrationSentence,
      affiliationPatternSentence,
      beneficialOwnerSentence,
    ]
      .filter(Boolean)
      .join(' ');
  })();

  const dataAdequacyParagraph = `Selain faktor likuiditas dan struktur kepemilikan, Penilai juga menelaah kecukupan serta konsistensi data yang tersedia terhadap ketentuan matriks klasifikasi Penilaian Bisnis dalam SE-2/PJ/2026. Berdasarkan evaluasi kelengkapan data historis SPT Tahunan (${histRange}), parameter makroekonomi Basis T-1 Tahun ${macroRefYear}, acuan sektor industri SEKI dan Aswath Damodaran, serta keterpenuhan daftar periksa data objek penilaian sebesar ${se2Summary.checkedCount} dari ${se2Summary.totalItems} indikator (${formatIdPct(se2Summary.completionPct, 0)}), objek penilaian diklasifikasikan ke dalam ${se2CategoryLabel} dengan ${se2ConditionLabel}. Kesesuaian profil data tersebut menjadi dasar penetapan pendekatan penilaian berupa ${se2Summary.selectedApproach} yang proses dan perhitungannya diuraikan pada Bab IV.`;

  const analisisLainnyaParagraphs: string[] = [
    marketabilityParagraph,
    ownershipParagraph,
    dataAdequacyParagraph,
  ];

  // ============================================================================
  // BAGIAN IV. PENILAIAN (Nomor 37 s.d. 46 Lampiran SE-2/PJ/2026)
  // ============================================================================
  const val = snapshot.valuation;
  const coc = snapshot.costOfCapital;
  const activeMode = val.activeApproachMode ?? 'dcf';
  const activeDcfMethod = val.activeDcfMethod ?? 'FCFF';
  const terminalGrowthPct = project.stage3.assumptions.terminalGrowthRatePct ?? 3;

  // Nomor (38): Pendekatan Penilaian sesuai Lampiran II PMK Nomor 79 Tahun 2023
  // Nomor (39): Definisi Pendekatan Penilaian sesuai PMK Nomor 79 Tahun 2023
  // Nomor (41): Metode Penilaian sesuai Lampiran II PMK Nomor 79 Tahun 2023
  let nomor38Pendekatan = 'Pendekatan Pendapatan';
  let nomor39Definisi =
    'pendekatan Penilaian yang menghasilkan indikasi nilai dengan mengonversi arus kas atau manfaat ekonomi masa depan menjadi nilai kini tunggal pada tanggal Penilaian';
  let nomor41Metode =
    activeDcfMethod === 'FCFE'
      ? 'Metode Diskonto Arus Kas (Discounted Cash Flow) dengan arus kas bebas untuk ekuitas (Free Cash Flow to Equity / FCFE)'
      : 'Metode Diskonto Arus Kas (Discounted Cash Flow) dengan arus kas bebas untuk perusahaan (Free Cash Flow to Firm / FCFF)';

  if (activeMode === 'ntav') {
    nomor38Pendekatan = 'Pendekatan Aset';
    nomor39Definisi =
      'pendekatan Penilaian yang menghasilkan indikasi nilai dengan menyesuaikan nilai buku aset dan liabilitas entitas pada neraca menjadi nilai pasar wajarnya pada tanggal Penilaian';
    nomor41Metode = 'Metode Penyesuaian Aset Bersih Berwujud (Net Tangible Asset Value / NTAV)';
  } else if (activeMode === 'reconciled') {
    nomor38Pendekatan = 'Pendekatan Pendapatan, Pendekatan Pasar, dan Pendekatan Aset';
    nomor39Definisi =
      'kombinasi pendekatan Penilaian berdasarkan konversi arus kas masa depan, perbandingan kelipatan pasar perusahaan pembanding, serta penyesuaian nilai pasar wajar aset bersih berwujud pada tanggal Penilaian';
    nomor41Metode = `rekonsiliasi Metode Diskonto Arus Kas (DCF ${activeDcfMethod}), Metode Pembanding Perusahaan Tercatat (Multiples), dan Metode Penyesuaian Aset Bersih Berwujud (NTAV)`;
  } else if (se2Summary.selectedApproach === 'Pendekatan Pasar') {
    nomor38Pendekatan = 'Pendekatan Pasar';
    nomor39Definisi =
      'pendekatan Penilaian yang menghasilkan indikasi nilai dengan membandingkan objek Penilaian dengan perusahaan atau transaksi pembanding sejenis yang memiliki informasi harga pasar yang tersedia';
    nomor41Metode =
      'Metode Pembanding Perusahaan Tercatat di Bursa Efek (Guideline Publicly Traded Company Method)';
  }

  // Nomor (37) & Nomor (40)
  const nomor37Objek = objekPenilaian;
  const nomor40Objek = objekPenilaianRingkas;

  const paragrafPembukaBabIV =
    'Penilaian dilakukan mengikuti ketentuan dalam Peraturan Menteri Keuangan Nomor 79 Tahun 2023 tentang Tata Cara Penilaian untuk Tujuan Perpajakan. Penilaian dilakukan dengan tahapan penyiapan bahan Penilaian, pengumpulan data objek dan data pendukung Penilaian, analisis data objek dan data pendukung Penilaian, penerapan pendekatan Penilaian yang sesuai dengan objek Penilaian, dan penyusunan Laporan Penilaian.';

  const paragrafPendekatanMetodeBabIV = `Pada laporan ini Penilaian dilakukan untuk menentukan nilai bisnis berupa ${nomor37Objek}. Untuk tujuan perpajakan, Penilaian dilakukan dengan menggunakan pendekatan dan metode sebagaimana diatur dalam Peraturan Menteri Keuangan Nomor 79 Tahun 2023, dan setelah dilakukan analisis terhadap objek Penilaian serta ketersediaan data yang diperoleh, maka dalam Penilaian ini kami menghitung nilai dengan menggunakan ${nomor38Pendekatan}, yang merupakan ${nomor39Definisi}. Untuk menghitung nilai ${nomor40Objek}, Penilai menggunakan ${nomor41Metode}.`;

  // Ringkasan pelaksanaan penilaian (mengalir alami, tanpa label titik dua)
  const discountRateLabel =
    activeDcfMethod === 'FCFE'
      ? `biaya ekuitas (Cost of Equity / Ke) sebesar ${formatIdPct(val.costOfEquityPct, 2)}`
      : `biaya modal rata-rata tertimbang (Weighted Average Cost of Capital / WACC) sebesar ${formatIdPct(val.waccPct, 2)}`;

  const baseEquity100 = Math.round(wf.step1BaseEquity100Pct || val.indicatedEquityBeforeAdj || 0);
  const dlocPctApplied = wf.step2DlocPctApplied ?? 0;
  const dlomPctApplied = wf.step3DlomPctApplied ?? 0;
  const totalEffDiscPct = wf.totalEffectiveDiscountPct ?? 0;
  const finalEquity100 = Math.round(
    wf.step3FinalFairValueOfEquity || val.finalFairMarketValueEquity || 0
  );
  const fairValuePerShare = Math.round(
    wf.step4ValuePerSharePostDiscounts || val.fairValuePerShare || 0
  );

  const pelaksanaanParagraphs: string[] = [];

  if (activeMode === 'ntav') {
    pelaksanaanParagraphs.push(
      `Dalam penerapan Metode Penyesuaian Aset Bersih Berwujud (NTAV), Penilai menggunakan posisi ekuitas buku terakhir berdasarkan laporan keuangan SPT Tahunan ${companyName} sebesar Rp${formatIdSignedInt(val.bookEquityLatest)} dan memperhitungkan penyesuaian nilai pasar wajar atas aset berwujud serta kewajiban kontinjensi. Berdasarkan perhitungan tersebut diperoleh indikasi nilai ekuitas 100% sebelum penyesuaian diskon atau premi sebesar Rp${formatIdInt(baseEquity100)}.`
    );
  } else if (activeMode === 'reconciled') {
    pelaksanaanParagraphs.push(
      `Dalam penerapan rekonsiliasi pendekatan, Penilai menyusun proyeksi laporan keuangan dan arus kas selama lima tahun (${projRange}) dengan tingkat pertumbuhan terminal sebesar ${formatIdPct(terminalGrowthPct, 2)} serta mendiskontokannya menggunakan ${discountRateLabel} yang diturunkan dari biaya ekuitas sebesar ${formatIdPct(val.costOfEquityPct, 2)} (Rf ${formatIdPct(coc.riskFreeRatePct, 2)}, ERP ${formatIdPct(coc.equityRiskPremiumPct, 2)}, dan beta terungkit ${formatIdDecimal(coc.appliedLeveredBeta, 2)}) dan biaya utang setelah pajak sebesar ${formatIdPct(val.costOfDebtAfterTaxPct, 2)}. Indikasi nilai ekuitas dari Metode DCF (${formatIdInt(Math.round(val.dcfEquityValue))}), Metode Pembanding Pasar (${formatIdInt(Math.round(val.multiplesBlendedEquityValue))}), dan Metode NTAV (${formatIdInt(Math.round(val.adjustedNavEquityValue))}) direkonsiliasi secara tertimbang menghasilkan indikasi nilai ekuitas 100% sebelum penyesuaian sebesar Rp${formatIdInt(baseEquity100)}.`
    );
  } else {
    pelaksanaanParagraphs.push(
      `Dalam pelaksanaan penilaian, Penilai menyusun proyeksi laporan keuangan dan arus kas selama lima tahun (${projRange}) berdasarkan kinerja historis entitas serta tren pertumbuhan sektor industri. Arus kas masa depan dan nilai terminal pada tingkat pertumbuhan jangka panjang sebesar ${formatIdPct(terminalGrowthPct, 2)} didiskontokan ke tanggal penilaian menggunakan ${discountRateLabel}, yang dibentuk dari biaya ekuitas sebesar ${formatIdPct(val.costOfEquityPct, 2)} (dengan tingkat imbal hasil bebas risiko ${formatIdPct(coc.riskFreeRatePct, 2)}, premi risiko ekuitas ${formatIdPct(coc.equityRiskPremiumPct, 2)}, dan beta terungkit ${formatIdDecimal(coc.appliedLeveredBeta, 2)}) serta biaya utang setelah pajak sebesar ${formatIdPct(val.costOfDebtAfterTaxPct, 2)}. Nilai kini arus kas eksplisit tercatat sebesar Rp${formatIdInt(Math.round(val.pvExplicitFcff))} dan nilai kini nilai terminal sebesar Rp${formatIdInt(Math.round(val.pvTerminalValue))}, yang setelah memperhitungkan utang bersih sebesar Rp${formatIdSignedInt(Math.round(val.netDebt))} menghasilkan indikasi nilai ekuitas 100% sebelum penyesuaian sebesar Rp${formatIdInt(baseEquity100)}.`
    );
  }

  const discountAdjustmentNarrative = (() => {
    const parts: string[] = [];
    if (dlocPctApplied > 0) {
      parts.push(
        `diskon ketidakmampuan mengendalikan (Discount for Lack of Control / DLOC) sebesar ${formatIdPct(dlocPctApplied, 2)} karena objek penilaian merupakan porsi kepemilikan non-pengendali`
      );
    }
    if (dlomPctApplied > 0) {
      parts.push(
        `diskon ketidakmampuan diperjualbelikan di pasar terbuka (Discount for Lack of Marketability / DLOM) sebesar ${formatIdPct(dlomPctApplied, 2)} karena status entitas sebagai perusahaan tertutup`
      );
    }
    if (parts.length > 0) {
      return `Selanjutnya, terhadap indikasi nilai ekuitas tersebut diterapkan penyesuaian berupa ${parts.join(' serta ')}, dengan diskon efektif gabungan sebesar ${formatIdPct(totalEffDiscPct, 2)}.`;
    }
    return 'Selanjutnya, terhadap indikasi nilai ekuitas tersebut telah dilakukan penelaahan atas faktor pengendalian maupun keterjualan saham sesuai profil kepemilikan dan status badan hukum objek penilaian.';
  })();

  const floorClause = wf.isFloorSptActive
    ? ` Mempertimbangkan ketentuan batas bawah nilai buku ekuitas SPT (safety floor sebesar Rp${formatIdInt(Math.round(wf.floorValuePerShare))} per lembar),`
    : '';

  pelaksanaanParagraphs.push(
    `${discountAdjustmentNarrative}${floorClause} Dengan demikian diperoleh Nilai Pasar Wajar atas 100% ekuitas ${companyName} sebesar Rp${formatIdInt(finalEquity100)} atau setara dengan Rp${formatIdInt(fairValuePerShare)} per lembar saham. Untuk porsi saham yang menjadi objek penilaian sebanyak ${formatIdInt(sharesTransferred)} lembar (${ownershipPctStr} dari total ${formatIdInt(totalShares)} lembar saham beredar), Nilai Pasar Wajar ditetapkan sebesar Rp${formatIdInt(kesimpulanNilaiRp)}.`
  );

  const bagianIVSummaryRows: LpnKeyValueRow[] = [
    { label: 'Pendekatan dan Metode Penilaian', value: `${nomor38Pendekatan} (${nomor41Metode})` },
    {
      label: activeDcfMethod === 'FCFE' ? 'Tingkat Diskonto (Cost of Equity / Ke)' : 'Tingkat Diskonto (WACC / Ke)',
      value:
        activeDcfMethod === 'FCFE'
          ? `Ke ${formatIdPct(val.costOfEquityPct, 2)} (Terminal Growth ${formatIdPct(terminalGrowthPct, 2)})`
          : `WACC ${formatIdPct(val.waccPct, 2)} (Ke ${formatIdPct(val.costOfEquityPct, 2)}, Kd After-Tax ${formatIdPct(val.costOfDebtAfterTaxPct, 2)})`,
    },
    {
      label: 'Indikasi Nilai Ekuitas 100% (Sebelum Diskon)',
      value: `Rp${formatIdInt(baseEquity100)}`,
    },
    {
      label: 'Penyesuaian DLOC dan DLOM (Efektif Gabungan)',
      value: `DLOC ${formatIdPct(dlocPctApplied, 2)} · DLOM ${formatIdPct(dlomPctApplied, 2)} (Total Efektif ${formatIdPct(totalEffDiscPct, 2)})`,
    },
    {
      label: 'Nilai Pasar Wajar Ekuitas 100%',
      value: `Rp${formatIdInt(finalEquity100)}`,
    },
    {
      label: 'Nilai Pasar Wajar per Lembar Saham',
      value: `Rp${formatIdInt(fairValuePerShare)}/lembar`,
    },
    {
      label: `Nilai Pasar Wajar Porsi Objek Penilaian (${ownershipPctStr})`,
      value: kesimpulanNilaiFormatted,
    },
  ];

  // Nomor (42)–(45): IV.B. Kesimpulan Nilai
  const nomor42 = `bisnis berupa ${objekPenilaianRingkas}`;
  const nomor43 = `${jenisNilai.officialText} sesuai Peraturan Menteri Keuangan Nomor 79 Tahun 2023 Pasal 5 ayat (1) huruf ${jenisNilai.code} untuk digunakan sebagai ${penggunaanHasil.officialText} sesuai Pasal 5 ayat (2) huruf ${penggunaanHasil.code}`;
  const nomor44 = `transaksi pengalihan saham sebanyak ${formatIdInt(sharesTransferred)} lembar (${ownershipPctStr}) pada ${companyName} milik ${taxpayerName}`;
  const nomor45 = tanggalPenilaian;

  const kesimpulanStatementParagraph = `Berdasarkan hasil analisis dan Penilaian terhadap objek Penilaian, serta mempertimbangkan berbagai faktor yang mempengaruhi nilai, kami menyimpulkan bahwa nilai ${nomor42} yang digunakan untuk menentukan ${nomor43} yang disebabkan oleh ${nomor44} per tanggal ${nomor45} adalah sebesar:`;

  // Nomor (46): Pengesahan Tim Penilai & Pejabat Mengetahui
  const mengetahuiJabatan = resolvePejabatMengetahuiJabatan(admin);

  return {
    tocEntries,
    pendahuluan: {
      sertifikasiLead: 'Kami menyatakan bahwa nilai yang dihasilkan adalah:',
      sertifikasiItems: [
        {
          letter: 'a.',
          text: 'berdasarkan pengetahuan kami dan berdasarkan data yang kami percayai;',
        },
        {
          letter: 'b.',
          text: 'berdasarkan pernyataan atas fakta yang dinyatakan dalam laporan Penilaian ini dan fakta tersebut adalah benar;',
        },
        {
          letter: 'c.',
          text: 'berdasarkan atas analisis, opini, dan kesimpulan, yang dibatasi oleh asumsi dan kondisi pembatas;',
        },
        {
          letter: 'd.',
          text: 'berdasarkan pada kondisi bahwa kami tidak memiliki kepentingan khusus atau pribadi, baik sekarang maupun pada masa yang akan datang, atas objek Penilaian; dan',
        },
        {
          letter: 'e.',
          text: 'telah disusun dan dibuat sesuai dengan Peraturan Menteri Keuangan Nomor 79 Tahun 2023 tentang Tata Cara Penilaian untuk Tujuan Perpajakan.',
        },
      ],
      ringkasanNilai: {
        objekPenilaian,
        lokasiObjekPenilaian: companyAddress,
        wpNpwp: taxpayerNpwp,
        wpNama: taxpayerName,
        wpAlamat: taxpayerAddress,
        gambaranUmum,
        tanggalPenilaian,
        kesimpulanJudul: 'Kesimpulan Nilai Bisnis Objek Penilaian',
        kesimpulanSubjudul:
          'kesimpulan nilai bisnis objek Penilaian berdasarkan hasil Penilaian kami sebesar:',
        kesimpulanNilaiRp,
        kesimpulanNilaiFormatted,
        kesimpulanNilaiTerbilang,
      },
      pernyataanPembatas: {
        butir1Lead: 'Penilai menyatakan sebagai berikut:',
        butir1Items: [
          {
            letter: 'a.',
            text: 'Penilaian dilakukan berdasarkan data dan informasi yang diberikan Wajib Pajak, dan atas ketidakbenaran data dan informasi dari Wajib Pajak bukan menjadi tanggung jawab Penilai;',
          },
          {
            letter: 'b.',
            text: 'kompetensi manajemen dalam memberikan data dan informasi merupakan tanggung jawab Wajib Pajak;',
          },
          {
            letter: 'c.',
            text: 'data dan informasi yang diperoleh dari berbagai sumber dianggap layak, setelah dilakukan analisis objektif oleh Penilai;',
          },
          {
            letter: 'd.',
            text: 'bahwa tidak satupun hal yang berkaitan dengan objek Penilaian disembunyikan, yang dapat mengakibatkan bertambah atau berkurangnya nilai, sehingga penilai tidak bertanggung jawab atas hal-hal tertentu yang disembunyikan oleh Wajib Pajak;',
          },
          {
            letter: 'e.',
            text: 'bahwa Penilaian telah dilaksanakan dengan mempertimbangkan seluruh batasan dan peraturan perundang-undangan yang berlaku atas objek pajak, kecuali dinyatakan lain; dan',
          },
          {
            letter: 'f.',
            text: 'Tim Penilai Pajak melaksanakan Penilaian dengan menaati dan menjunjung tinggi Kode Etik Pegawai Direktorat Jenderal Pajak; dan',
          },
          {
            letter: 'g.',
            text: 'Tim Penilai Pajak tidak meminta atau menerima segala pemberian dalam bentuk apapun dari Wajib Pajak.',
          },
        ],
        butir2Lead: 'Laporan Penilaian ini dibuat dengan syarat yang membatasi sebagai berikut:',
        butir2Items: [
          {
            letter: 'a.',
            text: 'kesimpulan nilai yang disampaikan dalam Laporan Penilaian ini, hanya berlaku sebagaimana tujuan Penilaian, penggunaan kesimpulan nilai di luar tujuan yang dimaksud dalam Laporan Penilaian ini, tidak boleh digunakan dan dinyatakan invalid apabila digunakan;',
          },
          {
            letter: 'b.',
            text: `objek Penilaian berupa ${nomor19};`,
          },
          {
            letter: 'c.',
            text: 'Laporan Penilaian ini bersifat rahasia dan tidak dapat disebarluaskan secara umum tanpa izin dari Direktorat Jenderal Pajak;',
          },
          {
            letter: 'd.',
            text: 'Penilai dapat diminta pendapatnya atau kesaksiannya apabila semata-mata berkaitan dengan penentuan nilai atas objek Penilaian dalam Laporan Penilaian ini;',
          },
          {
            letter: 'e.',
            text: 'baik seluruhnya maupun sebagian dari Laporan Penilaian ini (khususnya kesimpulan nilai, identitas Penilai, dan identitas Wajib Pajak), tidak boleh disebarluaskan untuk umum melalui iklan, berita, atau media lainnya, tanpa persetujuan terlebih dahulu dari Direktorat Jenderal Pajak;',
          },
          {
            letter: 'f.',
            text: 'Laporan Penilaian didasarkan pada kondisi pada saat dilakukan Penilaian berdasarkan data dan informasi yang diperoleh dari Wajib Pajak, data dan informasi yang diperoleh dari basis data perpajakan, data dan informasi yang diperoleh dari sumber informasi lainnya, serta pengalaman dan pengamatan Penilai;',
          },
          {
            letter: 'g.',
            text: `data yang dipergunakan dalam Laporan Penilaian ini merupakan data yang dikumpulkan sampai dengan ${nomor20};`,
          },
          {
            letter: 'h.',
            text: 'Pegawai pajak tidak dapat dituntut, baik secara perdata maupun pidana, apabila dalam melaksanakan tugasnya didasarkan pada iktikad baik dan sesuai dengan ketentuan peraturan perundang-undangan perpajakan sesuai dengan ketentuan Undang-Undang Republik Indonesia Nomor 7 Tahun 1983 tentang Ketentuan Umum dan Tata Cara Perpajakan sebagaimana telah beberapa kali diubah terakhir dengan Undang-Undang Nomor 6 Tahun 2023 tentang Penetapan Peraturan Pemerintah Pengganti Undang-Undang Nomor 2 Tahun 2022 tentang Cipta Kerja Menjadi Undang-Undang;',
          },
          {
            letter: 'i.',
            text: 'penggunaan pendekatan, metode, dan prosedur Penilaian dalam Laporan Penilaian ini adalah sah sepanjang sesuai dengan ketentuan Peraturan Menteri Keuangan Nomor 79 Tahun 2023;',
          },
          {
            letter: 'j.',
            text: `tugas, tanggung jawab, dan wewenang Penilai, dalam Laporan Penilaian ini hanya sebatas menilai objek Penilaian untuk penentuan nilai ${nomor21} dengan menggunakan pendekatan ${nomor22}; dan`,
          },
          {
            letter: 'k.',
            text: 'tidak ada perubahan materiil yang terjadi pada objek Penilaian dari tanggal data yang digunakan dengan tanggal Penilaian.',
          },
        ],
      },
      dasarPenugasan: {
        items: [
          {
            num: 1,
            text: `Penilaian dilakukan berdasarkan Surat Perintah Penilaian Nomor ${nomorSppn} tanggal ${tanggalSppn}.`,
          },
          {
            num: 2,
            text: `Tujuan Penilaian yaitu memperoleh nilai bisnis berupa ${jenisNilai.officialText} (PMK Nomor 79 Tahun 2023 Pasal 5 ayat (1) huruf ${jenisNilai.code}) yang digunakan untuk menentukan ${penggunaanHasil.officialText} atas pengalihan ${objekPenilaianRingkas} (PMK Nomor 79 Tahun 2023 Pasal 5 ayat (2) huruf ${penggunaanHasil.code}).`,
          },
        ],
      },
      peninjauanLapangan: {
        jenisPelaksanaan,
        items: [
          {
            num: 1,
            text: `Penilaian ini dilakukan melalui Penilaian ${jenisPelaksanaanLabel} yaitu ${definisiPelaksanaan}.`,
          },
          {
            num: 2,
            text: `Tanggal Penilaian adalah tanggal ${tanggalPenilaian} dengan batasan tidak ada perubahan materiil yang terjadi pada objek Penilaian dari tanggal data yang digunakan.`,
          },
        ],
      },
      dataDigunakan: {
        lead: 'Dalam laporan ini, Penilai menggunakan data dan informasi yang diperoleh dari Wajib Pajak, data dan informasi yang diperoleh dari basis data perpajakan, dan data dan informasi yang diperoleh dari sumber informasi lainnya, antara lain:',
        items: dataDigunakanItems,
      },
      daftarIstilah: {
        items: daftarIstilahItems,
      },
    },
    bagianII: {
      informasiTransaksi: {
        items: informasiTransaksiItems,
        ahuTable,
      },
      informasiWajibPajak: {
        intro:
          'Subjek Penilaian adalah Wajib Pajak yang melakukan transaksi pengalihan saham/penyertaan modal dan/atau pihak yang terkait langsung dengan objek Penilaian, dengan profil sebagai berikut:',
        rows: informasiWajibPajakRows,
      },
      informasiObjekPenilaian: {
        intro:
          'Objek Penilaian adalah penyertaan modal/saham pada entitas bisnis berikut ini yang diklasifikasikan sebagai Penilaian Bisnis Kriteria II sesuai ketentuan SE-2/PJ/2026:',
        identitasRows: identitasObjekRows,
        strukturSahamRows,
        financialYears,
        financialRows,
        kondisiUsahaNote,
      },
    },
    bagianIII: {
      referenceYear: macroRefYear,
      ekonomiMakro: {
        paragraphs: ekonomiMakroParagraphs,
        indicatorRows: macroIndicatorRows,
      },
      sektorIndustri: {
        overviewParagraphs: sektorOverviewParagraphs,
        siklusHidupParagraph,
        sectorSummaryRows,
        fiveForcesParagraphs,
        fiveForcesRows,
        swotParagraphs,
        swotMatrix,
      },
      objekPenilaian: {
        performanceParagraphs,
        ratioYears,
        ratioRows,
        ratioInterpretationParagraphs,
      },
      analisisLainnya: {
        paragraphs: analisisLainnyaParagraphs,
      },
    },
    bagianIV: {
      prosesPenilaian: {
        paragrafPembuka: paragrafPembukaBabIV,
        paragrafPendekatanMetode: paragrafPendekatanMetodeBabIV,
        pelaksanaanParagraphs,
        summaryRows: bagianIVSummaryRows,
      },
      kesimpulanNilai: {
        statementParagraph: kesimpulanStatementParagraph,
        nilaiRp: kesimpulanNilaiRp,
        nilaiFormatted: kesimpulanNilaiFormatted,
        nilaiTerbilang: kesimpulanNilaiTerbilang,
      },
      pengesahan: {
        kotaTanggal: `${admin.kotaKkpn || 'Jakarta'}, ${admin.tanggalKkpn || '-'}`,
        anggotaName: admin.anggotaTimName?.trim() || '........................',
        ketuaName: admin.ketuaTimName?.trim() || '........................',
        supervisorName: admin.supervisorName?.trim() || '........................',
        mengetahuiJabatan,
        mengetahuiName: admin.pejabatMengetahuiName?.trim() || '........................',
      },
    },
  };
}
