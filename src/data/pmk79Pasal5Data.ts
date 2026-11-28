export type Pmk79JenisNilaiCode =
  | 'a'
  | 'b'
  | 'c'
  | 'd'
  | 'e'
  | 'f'
  | 'g'
  | 'h'
  | 'i'
  | 'j'
  | 'k'
  | 'l'
  | 'm'
  | 'n'
  | 'o'
  | 'p'
  | 'q'
  | 'r';

export type Pmk79PenggunaanHasilCode =
  | 'a'
  | 'b'
  | 'c'
  | 'd'
  | 'e'
  | 'f'
  | 'g'
  | 'h'
  | 'i';

export interface Pmk79JenisNilaiOption {
  code: Pmk79JenisNilaiCode;
  shortTitle: string;
  dropdownLabel: string;
  officialText: string;
}

export interface Pmk79PenggunaanHasilOption {
  code: Pmk79PenggunaanHasilCode;
  shortTitle: string;
  dropdownLabel: string;
  officialText: string;
}

export const PMK79_PASAL_5_AYAT_1_LEAD =
  'Nilai harta berwujud, harta tidak berwujud, dan bisnis yang diperoleh dari Penilaian sebagaimana dimaksud dalam Pasal 4 ayat (1) meliputi:';

export const PMK79_PASAL_5_AYAT_2_LEAD =
  'Hasil Penilaian sebagaimana dimaksud pada ayat (1) digunakan sebagai:';

export const PMK79_PASAL_5_AYAT_1_OPTIONS: readonly Pmk79JenisNilaiOption[] = [
  {
    code: 'a',
    shortTitle: 'Imbalan natura dan/atau kenikmatan (Ps. 4(1)a UU PPh)',
    dropdownLabel: '(a) — Imbalan natura dan/atau kenikmatan (Ps. 4(1)a UU PPh)',
    officialText:
      'nilai imbalan dalam bentuk natura dan/atau kenikmatan sebagaimana diatur dalam Pasal 4 ayat (1) huruf a Undang-Undang Pajak Penghasilan beserta penjelasannya yang berkaitan dengan harta berwujud dan harta tidak berwujud',
  },
  {
    code: 'b',
    shortTitle: 'Pengalihan/persewaan tanah & bangunan, jasa konstruksi, real estat (Ps. 4(2)d UU PPh)',
    dropdownLabel:
      '(b) — Pengalihan/persewaan tanah & bangunan, konstruksi, real estat (Ps. 4(2)d UU PPh)',
    officialText:
      'penghasilan dari transaksi pengalihan harta atas tanah dan/atau bangunan, usaha jasa konstruksi, usaha real estat, dan persewaan tanah dan/atau bangunan yang dikenakan pajak penghasilan yang bersifat final sebagaimana diatur dalam Pasal 4 ayat (2) huruf d Undang-Undang Pajak Penghasilan',
  },
  {
    code: 'c',
    shortTitle: 'Jual beli harta hubungan istimewa (Ps. 10(1) UU PPh)',
    dropdownLabel: '(c) — Jual beli harta hubungan istimewa (Ps. 10(1) UU PPh)',
    officialText:
      'harga perolehan atau harga penjualan dalam hal terjadi jual beli harta yang dipengaruhi hubungan istimewa yaitu jumlah yang seharusnya dikeluarkan atau diterima berdasarkan harga pasar sebagaimana diatur dalam Pasal 10 ayat (1) Undang-Undang Pajak Penghasilan',
  },
  {
    code: 'd',
    shortTitle: 'Tukar-menukar harta (Ps. 10(2) UU PPh)',
    dropdownLabel: '(d) — Tukar-menukar harta (Ps. 10(2) UU PPh)',
    officialText:
      'nilai perolehan atau nilai penjualan dalam hal terjadi tukar-menukar harta yaitu jumlah yang seharusnya dikeluarkan atau diterima berdasarkan harga pasar sebagaimana diatur dalam Pasal 10 ayat (2) Undang-Undang Pajak Penghasilan',
  },
  {
    code: 'e',
    shortTitle:
      'Likuidasi/penggabungan/peleburan/pemekaran/pemecahan/pengambilalihan usaha (Ps. 10(3) UU PPh)',
    dropdownLabel:
      '(e) — Likuidasi/penggabungan/peleburan/pemekaran/pemecahan/pengambilalihan usaha (Ps. 10(3) UU PPh)',
    officialText:
      'nilai perolehan atau pengalihan harta dalam rangka likuidasi, penggabungan, peleburan, pemekaran, pemecahan, atau pengambilalihan usaha yaitu jumlah yang seharusnya dikeluarkan atau diterima berdasarkan harga pasar sebagaimana diatur dalam Pasal 10 ayat (3) Undang-Undang Pajak Penghasilan',
  },
  {
    code: 'f',
    shortTitle: 'Dasar pengalihan harta (Ps. 10(4) & (5) UU PPh)',
    dropdownLabel: '(f) — Dasar pengalihan harta (Ps. 10(4) & (5) UU PPh)',
    officialText:
      'dasar pengalihan harta yaitu nilai sisa buku atau nilai yang ditetapkan oleh Direktur Jenderal Pajak atau nilai pasar dari harta sebagaimana diatur dalam Pasal 10 ayat (4) dan ayat (5) Undang-Undang Pajak Penghasilan',
  },
  {
    code: 'g',
    shortTitle: 'Harga perolehan/nilai sisa buku harta berwujud untuk penyusutan (Ps. 11 UU PPh)',
    dropdownLabel:
      '(g) — Harga perolehan/nilai sisa buku harta berwujud untuk penyusutan (Ps. 11 UU PPh)',
    officialText:
      'harga perolehan atau nilai sisa buku harta berwujud yang mempengaruhi besarnya biaya penyusutan sebagaimana diatur dalam Pasal 11 Undang-Undang Pajak Penghasilan',
  },
  {
    code: 'h',
    shortTitle: 'Harga perolehan/nilai sisa buku harta tak berwujud untuk amortisasi (Ps. 11A UU PPh)',
    dropdownLabel:
      '(h) — Harga perolehan/nilai sisa buku harta tak berwujud untuk amortisasi (Ps. 11A UU PPh)',
    officialText:
      'harga perolehan atau nilai sisa buku harta tak berwujud yang mempengaruhi besarnya biaya amortisasi sebagaimana diatur dalam Pasal 11A Undang-Undang Pajak Penghasilan',
  },
  {
    code: 'i',
    shortTitle: 'Penentuan kembali penghasilan, pengurangan & utang sebagai modal (Ps. 18(3) UU PPh)',
    dropdownLabel:
      '(i) — Penentuan kembali penghasilan, pengurangan & utang sebagai modal (Ps. 18(3) UU PPh)',
    officialText:
      'nilai untuk menentukan kembali besarnya penghasilan dan pengurangan serta utang sebagai modal sebagaimana diatur dalam Pasal 18 ayat (3) Undang-Undang Pajak Penghasilan',
  },
  {
    code: 'j',
    shortTitle: 'Harga transaksi hubungan istimewa APA/kerja sama lintas otoritas (Ps. 18(3a) UU PPh)',
    dropdownLabel:
      '(j) — Harga transaksi hubungan istimewa lintas otoritas pajak (Ps. 18(3a) UU PPh)',
    officialText:
      'harga transaksi antar pihak-pihak yang mempunyai hubungan istimewa dalam melakukan perjanjian dengan Wajib Pajak dan bekerja sama dengan pihak otoritas pajak negara lain sebagaimana diatur dalam Pasal 18 ayat (3a) Undang-Undang Pajak Penghasilan',
  },
  {
    code: 'k',
    shortTitle: 'Nilai wajar aktiva / penilaian kembali aktiva tetap (Ps. 19 UU PPh)',
    dropdownLabel: '(k) — Nilai wajar aktiva / revaluasi aktiva tetap (Ps. 19 UU PPh)',
    officialText:
      'nilai wajar aktiva apabila terjadi ketidaksesuaian unsur biaya dengan penghasilan sebagaimana diatur dalam Pasal 19 Undang-Undang Pajak Penghasilan dan Peraturan Menteri yang mengatur mengenai penilaian kembali aktiva tetap untuk tujuan perpajakan',
  },
  {
    code: 'l',
    shortTitle: 'Persediaan/aktiva tersisa saat pembubaran perusahaan (Ps. 1A(1)e UU PPN)',
    dropdownLabel:
      '(l) — Persediaan/aktiva tersisa saat pembubaran perusahaan (Ps. 1A(1)e UU PPN)',
    officialText:
      'harga pasar wajar untuk barang kena pajak berupa persediaan dan/atau aktiva yang menurut tujuan semula tidak untuk diperjualbelikan, yang masih tersisa pada saat pembubaran perusahaan sebagaimana diatur dalam Pasal 1A ayat (1) huruf e Undang-Undang Pajak Pertambahan Nilai',
  },
  {
    code: 'm',
    shortTitle: 'Harga jual/penggantian dipengaruhi hubungan istimewa (Ps. 2(1) UU PPN)',
    dropdownLabel: '(m) — Harga jual/penggantian hubungan istimewa (Ps. 2(1) UU PPN)',
    officialText:
      'harga jual atau penggantian yang dihitung berdasarkan harga pasar wajar dalam hal dipengaruhi oleh hubungan istimewa sebagaimana diatur dalam Pasal 2 ayat (1) Undang-Undang Pajak Pertambahan Nilai',
  },
  {
    code: 'n',
    shortTitle: 'Nilai kegiatan membangun sendiri / KMS (Ps. 16C UU PPN)',
    dropdownLabel: '(n) — Nilai kegiatan membangun sendiri / KMS (Ps. 16C UU PPN)',
    officialText:
      'nilai kegiatan membangun sendiri sebesar jumlah biaya yang dikeluarkan dan/atau yang dibayarkan untuk membangun sendiri sebagai dasar pengenaan pajak sebagaimana diatur dalam Pasal 16C Undang-Undang Pajak Pertambahan Nilai',
  },
  {
    code: 'o',
    shortTitle: 'Penyerahan BKP aktiva tidak untuk diperjualbelikan (Ps. 16D UU PPN)',
    dropdownLabel: '(o) — Penyerahan BKP aktiva tidak untuk diperjualbelikan (Ps. 16D UU PPN)',
    officialText:
      'harga pasar atas penyerahan barang kena pajak berupa aktiva yang menurut tujuan semula tidak untuk diperjualbelikan oleh pengusaha kena pajak sebagaimana diatur dalam Pasal 16D Undang-Undang Pajak Pertambahan Nilai',
  },
  {
    code: 'p',
    shortTitle: 'Harga limit penjualan barang sitaan secara lelang (Ps. 2(3) UU PPSP)',
    dropdownLabel: '(p) — Harga limit penjualan barang sitaan lelang (Ps. 2(3) UU PPSP)',
    officialText:
      'harga limit untuk penjualan barang sitaan secara lelang sebagaimana diatur dalam Pasal 2 ayat (3) Undang-Undang Penagihan Pajak dengan Surat Paksa',
  },
  {
    code: 'q',
    shortTitle: 'Nilai barang yang disita (Ps. 14(2) UU PPSP)',
    dropdownLabel: '(q) — Nilai barang yang disita (Ps. 14(2) UU PPSP)',
    officialText:
      'nilai barang yang disita sebagaimana diatur dalam Pasal 14 ayat (2) Undang-Undang Penagihan Pajak dengan Surat Paksa',
  },
  {
    code: 'r',
    shortTitle: 'Harga jual barang sitaan dikecualikan dari lelang (Ps. 25(2) UU PPSP)',
    dropdownLabel: '(r) — Harga jual barang sitaan di luar lelang (Ps. 25(2) UU PPSP)',
    officialText:
      'harga jual untuk barang sitaan yang penjualannya dikecualikan dari penjualan secara lelang sebagaimana diatur dalam Pasal 25 ayat (2) Undang-Undang Penagihan Pajak dengan Surat Paksa dan Peraturan Pemerintah yang mengatur mengenai tata cara penjualan barang sitaan yang dikecualikan dari penjualan secara lelang',
  },
] as const;

export const PMK79_PASAL_5_AYAT_2_OPTIONS: readonly Pmk79PenggunaanHasilOption[] = [
  {
    code: 'a',
    shortTitle: 'Pengawasan',
    dropdownLabel: '(a) — Pengawasan',
    officialText:
      'dasar penghitungan pajak terutang dalam analisis atau penelitian pemenuhan kewajiban perpajakan saat dilakukan pengawasan',
  },
  {
    code: 'b',
    shortTitle: 'Pemeriksaan',
    dropdownLabel: '(b) — Pemeriksaan',
    officialText:
      'dasar penghitungan pajak terutang dalam pengujian pemenuhan kewajiban perpajakan saat dilakukan pemeriksaan',
  },
  {
    code: 'c',
    shortTitle: 'Prosedur persetujuan bersama (MAP)',
    dropdownLabel: '(c) — Prosedur persetujuan bersama (MAP)',
    officialText:
      'dasar penentuan harga transfer yang wajar dalam analisis dan penentuan posisi runding saat dilakukan prosedur persetujuan bersama',
  },
  {
    code: 'd',
    shortTitle: 'Kesepakatan harga transfer (APA)',
    dropdownLabel: '(d) — Kesepakatan harga transfer (APA)',
    officialText:
      'dasar penentuan harga transfer yang wajar dalam analisis dan penentuan posisi runding saat dilakukan kesepakatan harga transfer',
  },
  {
    code: 'e',
    shortTitle: 'Penyelesaian keberatan',
    dropdownLabel: '(e) — Penyelesaian keberatan',
    officialText: 'dasar penghitungan pajak terutang dalam keputusan pada penyelesaian keberatan',
  },
  {
    code: 'f',
    shortTitle: 'Pengurangan atau pembatalan ketetapan pajak',
    dropdownLabel: '(f) — Pengurangan atau pembatalan ketetapan pajak',
    officialText:
      'dasar penghitungan pajak terutang dalam keputusan pada penyelesaian permohonan pengurangan atau pembatalan ketetapan pajak',
  },
  {
    code: 'g',
    shortTitle: 'Penagihan',
    dropdownLabel: '(g) — Penagihan',
    officialText:
      'dasar penentuan nilai jaminan aset berwujud, nilai barang yang disita, harga limit, dan harga jual untuk barang sitaan yang penjualannya dikecualikan dari penjualan secara lelang saat dilakukan penagihan',
  },
  {
    code: 'h',
    shortTitle: 'Pemeriksaan bukti permulaan',
    dropdownLabel: '(h) — Pemeriksaan bukti permulaan',
    officialText:
      'dasar penghitungan kerugian pada pendapatan negara pada saat dilakukan pemeriksaan bukti permulaan',
  },
  {
    code: 'i',
    shortTitle: 'Penyidikan',
    dropdownLabel: '(i) — Penyidikan',
    officialText:
      'dasar penghitungan dan pemulihan kerugian pada pendapatan negara pada saat dilakukan penyidikan',
  },
] as const;

export const DEFAULT_PMK79_JENIS_NILAI_CODE: Pmk79JenisNilaiCode = 'c';
export const DEFAULT_PMK79_PENGGUNAAN_HASIL_CODE: Pmk79PenggunaanHasilCode = 'a';

export function getPmk79JenisNilaiByCode(code?: string): Pmk79JenisNilaiOption {
  return (
    PMK79_PASAL_5_AYAT_1_OPTIONS.find((opt) => opt.code === code) ??
    PMK79_PASAL_5_AYAT_1_OPTIONS.find((opt) => opt.code === DEFAULT_PMK79_JENIS_NILAI_CODE)!
  );
}

export function getPmk79PenggunaanHasilByCode(code?: string): Pmk79PenggunaanHasilOption {
  return (
    PMK79_PASAL_5_AYAT_2_OPTIONS.find((opt) => opt.code === code) ??
    PMK79_PASAL_5_AYAT_2_OPTIONS.find((opt) => opt.code === DEFAULT_PMK79_PENGGUNAAN_HASIL_CODE)!
  );
}
