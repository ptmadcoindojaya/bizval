import { ComputedNeracaYear, NeracaYearData, NeracaAccountRow } from '../types/financial';
import { HistoricalYearRecord } from '../types/valuation';

/**
 * Daftar Akun Standar Lampiran Khusus 8A-6 / Neraca Standar DJP
 */
export const STANDARD_8A6_ACCOUNTS: (NeracaAccountRow & { aliases: string[] })[] = [
  // --- AKTIVA LANCAR (1 - 11) ---
  {
    kode: '8A-6',
    noAkun: 1,
    uraian: 'KAS DAN SETARA KAS',
    category: 'aktiva_lancar',
    key: 'kasDanSetaraKas',
    aliases: ['kas dan setara kas', 'kas & setara kas', 'cash and cash equivalents', 'kas dan bank'],
  },
  {
    kode: '8A-6',
    noAkun: 2,
    uraian: 'INVESTASI SEMENTARA',
    category: 'aktiva_lancar',
    key: 'investasiSementara',
    aliases: ['investasi sementara', 'surat berharga', 'temporary investments', 'short term investments'],
  },
  {
    kode: '8A-6',
    noAkun: 3,
    uraian: 'PIUTANG USAHA PIHAK KETIGA',
    category: 'aktiva_lancar',
    key: 'piutangUsahaPihakKetiga',
    aliases: ['piutang usaha pihak ketiga', 'piutang usaha pihak ke-3', 'piutang pihak ketiga', 'piutang usaha pihak ketiga ', 'trade receivables third parties'],
  },
  {
    kode: '8A-6',
    noAkun: 4,
    uraian: 'PIUTANG USAHA PIHAK YANG MEMPUNYAI HUBUNGAN ISTIMEWA',
    category: 'aktiva_lancar',
    key: 'piutangUsahaPihakIstimewa',
    aliases: ['piutang usaha pihak yang mempu', 'piutang usaha pihak yang mempunyai hubungan istimewa', 'piutang hubungan istimewa', 'piutang pihak istimewa'],
  },
  {
    kode: '8A-6',
    noAkun: 5,
    uraian: 'PIUTANG LAIN-LAIN PIHAK KETIGA',
    category: 'aktiva_lancar',
    key: 'piutangLainPihakKetiga',
    aliases: ['piutang lain-lain pihak ketiga', 'piutang lain pihak ketiga', 'piutang lain-lain pihak ke-3', 'piutang lain pihak ke-3'],
  },
  {
    kode: '8A-6',
    noAkun: 6,
    uraian: 'PIUTANG LAIN-LAIN PIHAK YANG MEMPUNYAI HUBUNGAN ISTIMEWA',
    category: 'aktiva_lancar',
    key: 'piutangLainPihakIstimewa',
    aliases: ['piutang lain-lain pihak yang men', 'piutang lain-lain pihak yang mempu', 'piutang lain hubungan istimewa', 'piutang lain-lain hubungan istimewa'],
  },
  {
    kode: '8A-6',
    noAkun: 7,
    uraian: 'PENYISIHAN PIUTANG RAGU-RAGU',
    category: 'aktiva_lancar',
    key: 'penyisihanPiutangRaguRagu',
    isContra: true,
    aliases: ['penyisihan piutang ragu-ragu', 'penyisihan piutang ragu ragu', 'cadangan piutang ragu-ragu'],
  },
  {
    kode: '8A-6',
    noAkun: 8,
    uraian: 'PERSEDIAAN',
    category: 'aktiva_lancar',
    key: 'persediaan',
    aliases: ['persediaan', 'persediaan barang', 'inventory', 'inventori'],
  },
  {
    kode: '8A-6',
    noAkun: 9,
    uraian: 'BEBAN DIBAYAR DI MUKA',
    category: 'aktiva_lancar',
    key: 'bebanDibayarDiMuka',
    aliases: ['beban dibayar di muka', 'biaya dibayar dimuka', 'biaya dibayar di muka', 'prepaid expenses'],
  },
  {
    kode: '8A-6',
    noAkun: 10,
    uraian: 'UANG MUKA PEMBELIAN',
    category: 'aktiva_lancar',
    key: 'uangMukaPembelian',
    aliases: [
      'uang muka pembelian',
      'uang muka pembelian barang',
      'uang muka kepada pemasok',
      'uang muka pemasok',
      'uang muka supplier',
      'uang muka vendor',
      'uang muka pengadaan',
      'advance to suppliers',
      'advances to suppliers',
      'down payment pembelian',
      'dp pembelian',
      'uang muka beli',
      'uang muka pemb',
    ],
  },
  {
    kode: '8A-6',
    noAkun: 11,
    uraian: 'AKTIVA LANCAR LAINNYA',
    category: 'aktiva_lancar',
    key: 'aktivaLancarLainnya',
    aliases: ['aktiva lancar lainnya', 'aset lancar lainnya', 'other current assets'],
  },

  // --- AKTIVA TIDAK LANCAR (12 - 20) ---
  {
    kode: '8A-6',
    noAkun: 12,
    uraian: 'PIUTANG JANGKA PANJANG',
    category: 'aktiva_tidak_lancar',
    key: 'piutangJangkaPanjang',
    aliases: ['piutang jangka panjang', 'long term receivables'],
  },
  {
    kode: '8A-6',
    noAkun: 13,
    uraian: 'TANAH DAN BANGUNAN',
    category: 'aktiva_tidak_lancar',
    key: 'tanahDanBangunan',
    aliases: ['tanah dan bangunan', 'tanah & bangunan', 'land and buildings'],
  },
  {
    kode: '8A-6',
    noAkun: 14,
    uraian: 'AKTIVA TETAP LAINNYA',
    category: 'aktiva_tidak_lancar',
    key: 'aktivaTetapLainnya',
    aliases: ['aktiva tetap lainnya', 'aset tetap lainnya', 'mesin dan peralatan', 'aktiva tetap'],
  },
  {
    kode: '8A-6',
    noAkun: 15,
    uraian: 'AKUMULASI PENYUSUTAN',
    category: 'aktiva_tidak_lancar',
    key: 'akumulasiPenyusutan',
    isContra: true,
    aliases: ['akumulasi penyusutan', 'akumulasi depresiasi', 'accumulated depreciation'],
  },
  {
    kode: '8A-6',
    noAkun: 16,
    uraian: 'INVESTASI PADA PERUSAHAAN ASOSIASI',
    category: 'aktiva_tidak_lancar',
    key: 'investasiPerusahaanAsosiasi',
    aliases: ['investasi pada perusahaan asosi', 'investasi pada perusahaan asosiasi', 'investasi entitas asosiasi'],
  },
  {
    kode: '8A-6',
    noAkun: 17,
    uraian: 'INVESTASI JANGKA PANJANG LAINNYA',
    category: 'aktiva_tidak_lancar',
    key: 'investasiJangkaPanjangLainnya',
    aliases: ['investasi jangka panjang lainny', 'investasi jangka panjang lainnya'],
  },
  {
    kode: '8A-6',
    noAkun: 18,
    uraian: 'HARTA TIDAK BERWUJUD',
    category: 'aktiva_tidak_lancar',
    key: 'hartaTidakBerwujud',
    aliases: ['harta tidak berwujud', 'aset tidak berwujud', 'aktiva tidak berwujud', 'intangible assets'],
  },
  {
    kode: '8A-6',
    noAkun: 19,
    uraian: 'AKTIVA PAJAK TANGGUHAN',
    category: 'aktiva_tidak_lancar',
    key: 'aktivaPajakTangguhan',
    aliases: ['aktiva pajak tangguhan', 'aset pajak tangguhan', 'deferred tax assets'],
  },
  {
    kode: '8A-6',
    noAkun: 20,
    uraian: 'AKTIVA TIDAK LANCAR LAINNYA',
    category: 'aktiva_tidak_lancar',
    key: 'aktivaTidakLancarLainnya',
    aliases: ['aktiva tidak lancar lainnya', 'aset tidak lancar lainnya', 'other non-current assets'],
  },

  // --- PASIVA - HUTANG LANCAR (1 - 10) ---
  {
    kode: '8A-6',
    noAkun: 1,
    uraian: 'HUTANG USAHA PIHAK KETIGA',
    category: 'hutang_lancar',
    key: 'hutangUsahaPihakKetiga',
    aliases: ['hutang usaha pihak ketiga', 'utang usaha pihak ketiga', 'utang dagang pihak ketiga', 'hutang pihak ketiga', 'utang pihak ketiga'],
  },
  {
    kode: '8A-6',
    noAkun: 2,
    uraian: 'HUTANG USAHA PIHAK YANG MEMPUNYAI HUBUNGAN ISTIMEWA',
    category: 'hutang_lancar',
    key: 'hutangUsahaPihakIstimewa',
    aliases: ['hutang usaha pihak yang mempu', 'hutang usaha pihak yang mempunyai hubungan istimewa', 'hutang usaha pihak hubungan istimewa', 'utang usaha pihak hubungan istimewa'],
  },
  {
    kode: '8A-6',
    noAkun: 3,
    uraian: 'HUTANG BUNGA',
    category: 'hutang_lancar',
    key: 'hutangBunga',
    aliases: ['hutang bunga', 'utang bunga', 'interest payable'],
  },
  {
    kode: '8A-6',
    noAkun: 4,
    uraian: 'HUTANG PAJAK',
    category: 'hutang_lancar',
    key: 'hutangPajak',
    aliases: ['hutang pajak', 'utang pajak', 'taxes payable', 'pajak terutang'],
  },
  {
    kode: '8A-6',
    noAkun: 5,
    uraian: 'HUTANG DEVIDEN',
    category: 'hutang_lancar',
    key: 'hutangDeviden',
    aliases: ['hutang deviden', 'hutang dividen', 'utang dividen', 'dividends payable'],
  },
  {
    kode: '8A-6',
    noAkun: 6,
    uraian: 'BIAYA YANG MASIH HARUS DIBAYAR',
    category: 'hutang_lancar',
    key: 'biayaYangMasihHarusDibayar',
    aliases: ['biaya yang masih harus dibayar', 'beban akrual', 'accrued expenses', 'biaya akrual'],
  },
  {
    kode: '8A-6',
    noAkun: 7,
    uraian: 'HUTANG BANK',
    category: 'hutang_lancar',
    key: 'hutangBank',
    aliases: ['hutang bank', 'utang bank', 'pinjaman bank jangka pendek', 'short term bank loans'],
  },
  {
    kode: '8A-6',
    noAkun: 8,
    uraian: 'BAGIAN HUTANG JANGKA PANJANG YANG JATUH TEMPO DALAM TAHUN BERJALAN',
    category: 'hutang_lancar',
    key: 'bagianHutangJangkaPanjangJatuhTempo',
    aliases: [
      'bagian hutang jangka panjang yang jatuh tempo dalam tahun berjalan',
      'bagian hutang jangka panjang yang jatuh tempo dalam tahun b',
      'bagian hutang jangka panjang y',
      'bagian utang jangka panjang yang jatuh tempo',
      'bagian utang jangka panjang yang jatuh tempo dalam tahun berjalan',
    ],
  },
  {
    kode: '8A-6',
    noAkun: 9,
    uraian: 'UANG MUKA PELANGGAN',
    category: 'hutang_lancar',
    key: 'uangMukaPelanggan',
    aliases: [
      'uang muka pelanggan',
      'uang muka konsumen',
      'uang muka penjualan',
      'uang muka dari pelanggan',
      'advances from customers',
      'advance from customers',
      'customer advances',
      'down payment penjualan',
      'dp penjualan',
      'uang muka pel',
    ],
  },
  {
    kode: '8A-6',
    noAkun: 10,
    uraian: 'KEWAJIBAN LANCAR LAINNYA',
    category: 'hutang_lancar',
    key: 'kewajibanLancarLainnya',
    aliases: ['kewajiban lancar lainnya', 'liabilitas lancar lainnya', 'utang lancar lainnya', 'hutang lancar lainnya'],
  },

  // --- PASIVA - KEWAJIBAN TIDAK LANCAR (11 - 15) ---
  {
    kode: '8A-6',
    noAkun: 11,
    uraian: 'HUTANG BANK JANGKA PANJANG',
    category: 'kewajiban_tidak_lancar',
    key: 'hutangBankJangkaPanjang',
    aliases: ['hutang bank jangka panjang', 'utang bank jangka panjang', 'long term bank loans'],
  },
  {
    kode: '8A-6',
    noAkun: 12,
    uraian: 'HUTANG USAHA JANGKA PANJANG PIHAK LAIN',
    category: 'kewajiban_tidak_lancar',
    key: 'hutangUsahaJangkaPanjangPihakKetiga',
    aliases: [
      'hutang usaha jangka panjang pihak lain',
      'hutang usaha jangka panjang pi',
      'hutang usaha jangka panjang pihak ketiga',
      'utang usaha jangka panjang pihak ketiga',
      'utang usaha jangka panjang pihak lain',
    ],
  },
  {
    kode: '8A-6',
    noAkun: 13,
    uraian: 'HUTANG USAHA JANGKA PANJANG PIHAK YANG MEMPUNYAI HUBUNGAN ISTIMEWA',
    category: 'kewajiban_tidak_lancar',
    key: 'hutangUsahaJangkaPanjangPihakIstimewa',
    aliases: [
      'hutang usaha jangka panjang pihak yang mempunyai hubungan',
      'hutang usaha jangka panjang pihak yang mempunyai hubungan istimewa',
      'piutang usaha jangka panjang p',
      'hutang usaha jangka panjang pihak istimewa',
    ],
  },
  {
    kode: '8A-6',
    noAkun: 14,
    uraian: 'KEWAJIBAN PAJAK TANGGUHAN',
    category: 'kewajiban_tidak_lancar',
    key: 'kewajibanPajakTangguhan',
    aliases: ['kewajiban pajak tangguhan', 'liabilitas pajak tangguhan', 'deferred tax liabilities'],
  },
  {
    kode: '8A-6',
    noAkun: 15,
    uraian: 'KEWAJIBAN TIDAK LANCAR LAINNYA',
    category: 'kewajiban_tidak_lancar',
    key: 'kewajibanTidakLancarLainnya',
    aliases: ['kewajiban tidak lancar lainnya', 'liabilitas jangka panjang lainnya', 'utang jangka panjang lainnya'],
  },

  // --- EKUITAS (16 - 20) ---
  {
    kode: '8A-6',
    noAkun: 16,
    uraian: 'MODAL SAHAM',
    category: 'ekuitas',
    key: 'modalSaham',
    aliases: ['modal saham', 'modal disetor', 'share capital', 'common stock'],
  },
  {
    kode: '8A-6',
    noAkun: 17,
    uraian: 'AGIO SAHAM (TAMBAHAN MODAL DISETOR)',
    category: 'ekuitas',
    key: 'agioSaham',
    aliases: [
      'agio saham (tambahan modal di',
      'agio saham (tambahan modal disetor)',
      'agio saham',
      'tambahan modal disetor',
    ],
  },
  {
    kode: '8A-6',
    noAkun: 18,
    uraian: 'LABA DITAHAN TAHUN-TAHUN SEBELUMNYA',
    category: 'ekuitas',
    key: 'labaDitahanTahunSebelumnya',
    aliases: [
      'laba ditahan tahun-tahun sebel',
      'laba ditahan tahun-tahun sebelumnya',
      'laba ditahan tahun sebelumnya',
      'saldo laba tahun lalu',
      'saldo laba tahun-tahun sebelumnya',
    ],
  },
  {
    kode: '8A-6',
    noAkun: 19,
    uraian: 'LABA DITAHAN TAHUN INI',
    category: 'ekuitas',
    key: 'labaDitahanTahunIni',
    aliases: ['laba ditahan tahun ini', 'laba tahun berjalan', 'saldo laba tahun ini', 'laba bersih tahun berjalan'],
  },
  {
    kode: '8A-6',
    noAkun: 20,
    uraian: 'EKUITAS LAIN-LAIN',
    category: 'ekuitas',
    key: 'ekuitasLainLain',
    aliases: ['ekuitas lain-lain', 'ekuitas lain lain', 'ekuitas lainnya'],
  },
];

/**
 * Pemetaan Akun Laba Rugi Transkrip 8A
 */
export const LABA_RUGI_MAPPING: { key: keyof NeracaYearData; no: number; uraian: string; aliases: string[] }[] = [
  {
    key: 'penjualanBersih',
    no: 1,
    uraian: 'PENJUALAN BERSIH',
    aliases: ['penjualan bersih', 'peredaran usaha', 'pendapatan usaha', 'omzet'],
  },
  {
    key: 'pembelian',
    no: 2,
    uraian: 'PEMBELIAN / BIAYA PRODUKSI',
    aliases: [
      'pembelian',
      'pembelian bersih',
      'jumlah biaya produksi',
      'harga pokok produksi',
      'bahan baku yang digunakan',
    ],
  },
  {
    key: 'persediaanAwal',
    no: 3,
    uraian: 'SALDO BARANG DAGANGAN / JADI - AWAL',
    aliases: [
      'saldo barang dagangan - awal',
      'saldo barang dagangan awal',
      'saldo barang jadi - awal',
      'saldo barang jadi awal',
      'persediaan awal',
    ],
  },
  {
    key: 'persediaanAkhir',
    no: 4,
    uraian: 'SALDO BARANG DAGANGAN / JADI - AKHIR',
    aliases: [
      'saldo barang dagangan - akhir',
      'saldo barang dagangan akhir',
      'saldo barang jadi - akhir',
      'saldo barang jadi akhir',
      'persediaan akhir',
    ],
  },
  {
    key: 'hpp',
    no: 5,
    uraian: 'HARGA POKOK PENJUALAN',
    aliases: [
      'harga pokok penjualan',
      'beban pokok penjualan',
      'beban pokok pendapatan',
      'hpp',
      'cogs',
    ],
  },
  {
    key: 'labaKotor',
    no: 6,
    uraian: 'LABA KOTOR',
    aliases: ['laba kotor', 'laba bruto', 'gross profit'],
  },
  {
    key: 'bebanPenjualan',
    no: 7,
    uraian: 'BEBAN PENJUALAN',
    aliases: ['beban penjualan', 'biaya penjualan', 'beban pemasaran'],
  },
  {
    key: 'bebanUmumDanAdministrasi',
    no: 8,
    uraian: 'BEBAN UMUM DAN ADMINISTRASI',
    aliases: [
      'beban umum dan administrasi',
      'beban umum dan adminstrasi',
      'beban umum & administrasi',
      'beban administrasi dan umum',
      'biaya umum dan administrasi',
    ],
  },
  {
    key: 'labaUsaha',
    no: 9,
    uraian: 'LABA USAHA',
    aliases: ['laba usaha', 'laba operasional', 'operating income', 'ebit'],
  },
  {
    key: 'penghasilanBebanLain',
    no: 10,
    uraian: 'PENGHASILAN/(BEBAN) LAIN',
    aliases: [
      'penghasilan/(beban) lain',
      'penghasilan/(beban) lain-lain',
      'penghasilan / (beban) lain-lain',
      'pendapatan/(beban) lain',
      'pendapatan/(beban) lain-lain',
      'pendapatan / (beban) lain-lain',
      'penghasilan beban lain',
      'penghasilan lain-lain',
      'penghasilan lain',
      'pendapatan lain-lain',
      'pendapatan lain',
      'penghasilan luar usaha',
      'pendapatan luar usaha',
      'beban lain',
    ],
  },
  {
    key: 'labaSebelumPajak',
    no: 12,
    uraian: 'LABA/RUGI SEBELUM PAJAK PENGHASILAN',
    aliases: ['laba/rugi sebelum pajak penghasilan', 'laba rugi sebelum pajak penghasilan', 'laba sebelum pajak', 'ebt'],
  },
  {
    key: 'bebanPajak',
    no: 13,
    uraian: 'BEBAN (MANFAAT) PAJAK PENGHASILAN',
    aliases: ['beban (manfaat) pajak penghasilan', 'beban manfaat pajak penghasilan', 'pajak penghasilan', 'beban pajak'],
  },
  {
    key: 'labaBersih',
    no: 18,
    uraian: 'LABA BERSIH',
    aliases: ['laba bersih', 'net income'],
  },
];

/**
 * Dataset Default 2017-2021
 */
export const EXACT_USER_IMAGE_DATA: NeracaYearData[] = [
  {
    year: 2017,
    kasDanSetaraKas: 0,
    investasiSementara: 0,
    piutangUsahaPihakKetiga: 0,
    piutangUsahaPihakIstimewa: 0,
    piutangLainPihakKetiga: 0,
    piutangLainPihakIstimewa: 0,
    penyisihanPiutangRaguRagu: 0,
    persediaan: 0,
    bebanDibayarDiMuka: 0,
    uangMukaPembelian: 0,
    aktivaLancarLainnya: 0,
    piutangJangkaPanjang: 0,
    tanahDanBangunan: 0,
    aktivaTetapLainnya: 0,
    akumulasiPenyusutan: 0,
    investasiPerusahaanAsosiasi: 0,
    investasiJangkaPanjangLainnya: 0,
    hartaTidakBerwujud: 0,
    aktivaPajakTangguhan: 0,
    aktivaTidakLancarLainnya: 0,
    hutangUsahaPihakKetiga: 0,
    hutangUsahaPihakIstimewa: 0,
    hutangBunga: 0,
    hutangPajak: 0,
    hutangDeviden: 0,
    biayaYangMasihHarusDibayar: 0,
    hutangBank: 0,
    bagianHutangJangkaPanjangJatuhTempo: 0,
    uangMukaPelanggan: 0,
    kewajibanLancarLainnya: 0,
    hutangBankJangkaPanjang: 0,
    hutangUsahaJangkaPanjangPihakKetiga: 0,
    hutangUsahaJangkaPanjangPihakIstimewa: 0,
    kewajibanPajakTangguhan: 0,
    kewajibanTidakLancarLainnya: 0,
    modalSaham: 0,
    agioSaham: 0,
    labaDitahanTahunSebelumnya: 0,
    labaDitahanTahunIni: 0,
    ekuitasLainLain: 0,
  },
  {
    year: 2018,
    kasDanSetaraKas: 0,
    investasiSementara: 0,
    piutangUsahaPihakKetiga: 0,
    piutangUsahaPihakIstimewa: 0,
    piutangLainPihakKetiga: 0,
    piutangLainPihakIstimewa: 0,
    penyisihanPiutangRaguRagu: 0,
    persediaan: 0,
    bebanDibayarDiMuka: 0,
    uangMukaPembelian: 0,
    aktivaLancarLainnya: 0,
    piutangJangkaPanjang: 0,
    tanahDanBangunan: 0,
    aktivaTetapLainnya: 0,
    akumulasiPenyusutan: 0,
    investasiPerusahaanAsosiasi: 0,
    investasiJangkaPanjangLainnya: 0,
    hartaTidakBerwujud: 0,
    aktivaPajakTangguhan: 0,
    aktivaTidakLancarLainnya: 0,
    hutangUsahaPihakKetiga: 0,
    hutangUsahaPihakIstimewa: 0,
    hutangBunga: 0,
    hutangPajak: 0,
    hutangDeviden: 0,
    biayaYangMasihHarusDibayar: 0,
    hutangBank: 0,
    bagianHutangJangkaPanjangJatuhTempo: 0,
    uangMukaPelanggan: 0,
    kewajibanLancarLainnya: 0,
    hutangBankJangkaPanjang: 0,
    hutangUsahaJangkaPanjangPihakKetiga: 0,
    hutangUsahaJangkaPanjangPihakIstimewa: 0,
    kewajibanPajakTangguhan: 0,
    kewajibanTidakLancarLainnya: 0,
    modalSaham: 0,
    agioSaham: 0,
    labaDitahanTahunSebelumnya: 0,
    labaDitahanTahunIni: 0,
    ekuitasLainLain: 0,
  },
  {
    year: 2019,
    kasDanSetaraKas: 12514176420,
    investasiSementara: 0,
    piutangUsahaPihakKetiga: 33744680397,
    piutangUsahaPihakIstimewa: 0,
    piutangLainPihakKetiga: 94331834,
    piutangLainPihakIstimewa: 0,
    penyisihanPiutangRaguRagu: 0,
    persediaan: 38350675031,
    bebanDibayarDiMuka: 125129780,
    uangMukaPembelian: 24885339642,
    aktivaLancarLainnya: 13935108281,
    piutangJangkaPanjang: 0,
    tanahDanBangunan: 0,
    aktivaTetapLainnya: 26792434791,
    akumulasiPenyusutan: 11452070353,
    investasiPerusahaanAsosiasi: 6000000000,
    investasiJangkaPanjangLainnya: 0,
    hartaTidakBerwujud: 644482900,
    aktivaPajakTangguhan: 0,
    aktivaTidakLancarLainnya: 51089384036,
    hutangUsahaPihakKetiga: 45525285065,
    hutangUsahaPihakIstimewa: 0,
    hutangBunga: 0,
    hutangPajak: 1216081154,
    hutangDeviden: 0,
    biayaYangMasihHarusDibayar: 0,
    hutangBank: 69445005685,
    bagianHutangJangkaPanjangJatuhTempo: 0,
    uangMukaPelanggan: 1717348710,
    kewajibanLancarLainnya: 34397879858,
    hutangBankJangkaPanjang: 0,
    hutangUsahaJangkaPanjangPihakKetiga: 0,
    hutangUsahaJangkaPanjangPihakIstimewa: 0,
    kewajibanPajakTangguhan: 0,
    kewajibanTidakLancarLainnya: 0,
    modalSaham: 20000000000,
    agioSaham: 0,
    labaDitahanTahunSebelumnya: 15173769542,
    labaDitahanTahunIni: 9248302745,
    ekuitasLainLain: 0,
    penjualanBersih: 285400000000,
    persediaanAwal: 32000000000,
    pembelian: 168000000000,
    persediaanAkhir: 38350675031,
    hpp: 161649324969,
    labaKotor: 123750675031,
    bebanPenjualan: 6850000000,
    bebanUmumDanAdministrasi: 26400000000,
    labaUsaha: 90500675031,
    penghasilanBebanLain: -12150000000,
    labaSebelumPajak: 78350675031,
    bebanPajak: 69102372286,
    labaBersih: 9248302745,
  },
  {
    year: 2020,
    kasDanSetaraKas: 32957828394,
    investasiSementara: 0,
    piutangUsahaPihakKetiga: 19707598849,
    piutangUsahaPihakIstimewa: 0,
    piutangLainPihakKetiga: 68531834,
    piutangLainPihakIstimewa: 0,
    penyisihanPiutangRaguRagu: 0,
    persediaan: 41141360556,
    bebanDibayarDiMuka: 380226931,
    uangMukaPembelian: 4450074488,
    aktivaLancarLainnya: 11564521519,
    piutangJangkaPanjang: 0,
    tanahDanBangunan: 34874374000,
    aktivaTetapLainnya: 29099997332,
    akumulasiPenyusutan: 15354910173,
    investasiPerusahaanAsosiasi: 6000000000,
    investasiJangkaPanjangLainnya: 0,
    hartaTidakBerwujud: 581568285,
    aktivaPajakTangguhan: 0,
    aktivaTidakLancarLainnya: 49231538623,
    hutangUsahaPihakKetiga: 23863984368,
    hutangUsahaPihakIstimewa: 0,
    hutangBunga: 0,
    hutangPajak: 1046325866,
    hutangDeviden: 0,
    biayaYangMasihHarusDibayar: 0,
    hutangBank: 70390766877,
    bagianHutangJangkaPanjangJatuhTempo: 0,
    uangMukaPelanggan: 23443113319,
    kewajibanLancarLainnya: 31371522135,
    hutangBankJangkaPanjang: 0,
    hutangUsahaJangkaPanjangPihakKetiga: 0,
    hutangUsahaJangkaPanjangPihakIstimewa: 0,
    kewajibanPajakTangguhan: 0,
    kewajibanTidakLancarLainnya: 0,
    modalSaham: 20000000000,
    agioSaham: 0,
    labaDitahanTahunSebelumnya: 20835541944,
    labaDitahanTahunIni: 23751456129,
    ekuitasLainLain: 0,
    penjualanBersih: 425860250000,
    persediaanAwal: 38350675031,
    pembelian: 236000000000,
    persediaanAkhir: 41141360556,
    hpp: 233209314475,
    labaKotor: 192650935525,
    bebanPenjualan: 9240000000,
    bebanUmumDanAdministrasi: 36450000000,
    labaUsaha: 146960935525,
    penghasilanBebanLain: -16840000000,
    labaSebelumPajak: 130120935525,
    bebanPajak: 106369479396,
    labaBersih: 23751456129,
  },
  {
    year: 2021,
    kasDanSetaraKas: 183992909299,
    investasiSementara: 0,
    piutangUsahaPihakKetiga: 63826482380,
    piutangUsahaPihakIstimewa: 0,
    piutangLainPihakKetiga: 103000000,
    piutangLainPihakIstimewa: 0,
    penyisihanPiutangRaguRagu: 0,
    persediaan: 50863953147,
    bebanDibayarDiMuka: 972793034,
    uangMukaPembelian: 23022081284,
    aktivaLancarLainnya: 97441552026,
    piutangJangkaPanjang: 0,
    tanahDanBangunan: 34874374000,
    aktivaTetapLainnya: 35005534035,
    akumulasiPenyusutan: 19575715301,
    investasiPerusahaanAsosiasi: 6000000000,
    investasiJangkaPanjangLainnya: 0,
    hartaTidakBerwujud: 516648096,
    aktivaPajakTangguhan: 0,
    aktivaTidakLancarLainnya: 71731782797,
    hutangUsahaPihakKetiga: 57087989355,
    hutangUsahaPihakIstimewa: 0,
    hutangBunga: 0,
    hutangPajak: 82827854362,
    hutangDeviden: 0,
    biayaYangMasihHarusDibayar: 1238000,
    hutangBank: 15000000000,
    bagianHutangJangkaPanjangJatuhTempo: 0,
    uangMukaPelanggan: 0,
    kewajibanLancarLainnya: 43746677471,
    hutangBankJangkaPanjang: 0,
    hutangUsahaJangkaPanjangPihakKetiga: 0,
    hutangUsahaJangkaPanjangPihakIstimewa: 0,
    kewajibanPajakTangguhan: 0,
    kewajibanTidakLancarLainnya: 0,
    modalSaham: 20000000000,
    agioSaham: 0,
    labaDitahanTahunSebelumnya: 44586998073,
    labaDitahanTahunIni: 354035797536,
    ekuitasLainLain: -68511160000,
    penjualanBersih: 1108730238475,
    persediaanAwal: 41141360557,
    pembelian: 555165851699,
    persediaanAkhir: 50863953147,
    hpp: 545443259109,
    labaKotor: 563286979366,
    bebanPenjualan: 13908496954,
    bebanUmumDanAdministrasi: 60217912212,
    labaUsaha: 489160570200,
    penghasilanBebanLain: -34772853524,
    labaSebelumPajak: 454387716676,
    bebanPajak: 100351919140,
    labaBersih: 354035797536,
  },
];

export function createEmptyNeracaYear(year: number): NeracaYearData {
  return {
    year,
    kasDanSetaraKas: 0,
    investasiSementara: 0,
    piutangUsahaPihakKetiga: 0,
    piutangUsahaPihakIstimewa: 0,
    piutangLainPihakKetiga: 0,
    piutangLainPihakIstimewa: 0,
    penyisihanPiutangRaguRagu: 0,
    persediaan: 0,
    bebanDibayarDiMuka: 0,
    uangMukaPembelian: 0,
    aktivaLancarLainnya: 0,
    piutangJangkaPanjang: 0,
    tanahDanBangunan: 0,
    aktivaTetapLainnya: 0,
    akumulasiPenyusutan: 0,
    investasiPerusahaanAsosiasi: 0,
    investasiJangkaPanjangLainnya: 0,
    hartaTidakBerwujud: 0,
    aktivaPajakTangguhan: 0,
    aktivaTidakLancarLainnya: 0,
    hutangUsahaPihakKetiga: 0,
    hutangUsahaPihakIstimewa: 0,
    hutangBunga: 0,
    hutangPajak: 0,
    hutangDeviden: 0,
    biayaYangMasihHarusDibayar: 0,
    hutangBank: 0,
    bagianHutangJangkaPanjangJatuhTempo: 0,
    uangMukaPelanggan: 0,
    kewajibanLancarLainnya: 0,
    hutangBankJangkaPanjang: 0,
    hutangUsahaJangkaPanjangPihakKetiga: 0,
    hutangUsahaJangkaPanjangPihakIstimewa: 0,
    kewajibanPajakTangguhan: 0,
    kewajibanTidakLancarLainnya: 0,
    modalSaham: 0,
    agioSaham: 0,
    labaDitahanTahunSebelumnya: 0,
    labaDitahanTahunIni: 0,
    ekuitasLainLain: 0,
  };
}

export function parseCleanNumber(val: string | number | undefined | null): number {
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  if (!val) return 0;

  let str = String(val).trim();
  if (!str || str === '-' || str === 'FALSE' || str === 'TRUE' || str === 'null' || str === 'n/a') {
    return 0;
  }

  const isNegative = (str.startsWith('(') && str.endsWith(')')) || str.startsWith('-');
  str = str.replace(/[()\-Rp$,\s]/g, '');
  str = str.replace(/\./g, '');
  str = str.replace(/,/g, '.');

  const num = parseFloat(str);
  if (isNaN(num)) return 0;
  return isNegative ? -num : num;
}

export function isNumericCell(str: string): boolean {
  if (!str) return false;
  const trimmed = str.trim();
  if (
    trimmed === '-' ||
    trimmed === '0' ||
    trimmed === 'FALSE' ||
    trimmed === 'TRUE' ||
    trimmed === '(0)' ||
    trimmed === 'null' ||
    trimmed === 'n/a'
  ) {
    return true;
  }
  const clean = trimmed.replace(/[()\-Rp$,\s.]/g, '').replace(/,/g, '.');
  return !isNaN(Number(clean)) && clean.length > 0;
}

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Pencocok Cerdas Akun Standar 8A-6
 */
export function matchStandardAccount(
  token: string,
  sideRestriction?: 'left_aktiva' | 'right_pasiva'
): typeof STANDARD_8A6_ACCOUNTS[0] | undefined {
  if (!token) return undefined;
  let norm = normalize(token);
  norm = norm
    .replace(/^8a\s*6\s*/, '')
    .replace(/^no\s*/, '')
    .replace(/^\d{1,2}[\s.-]+/, '')
    .replace(/^dikurangi\s*/, '')
    .trim();

  if (!norm || norm.length < 3) return undefined;

  if (
    norm === 'uraian' ||
    norm === 'nilai rupiah' ||
    norm === 'nilai' ||
    norm === 'rupiah' ||
    norm === 'no' ||
    norm.startsWith('jumlah') ||
    norm.startsWith('total') ||
    norm.startsWith('elemen dari')
  ) {
    return undefined;
  }

  const candidateAccounts = STANDARD_8A6_ACCOUNTS.filter((acc) => {
    if (sideRestriction === 'left_aktiva') {
      return acc.category === 'aktiva_lancar' || acc.category === 'aktiva_tidak_lancar';
    }
    if (sideRestriction === 'right_pasiva') {
      return (
        acc.category === 'hutang_lancar' ||
        acc.category === 'kewajiban_tidak_lancar' ||
        acc.category === 'ekuitas'
      );
    }
    return true;
  });

  // ATURAN 1: Uang Muka Pembelian vs Uang Muka Pelanggan
  const isUangMuka =
    norm.includes('uang muka') ||
    norm.includes('down payment') ||
    norm.includes('advance') ||
    norm.includes('dp');

  if (isUangMuka) {
    if (
      norm.includes('pembelian') ||
      norm.includes('pemasok') ||
      norm.includes('supplier') ||
      norm.includes('vendor') ||
      norm.includes('beli') ||
      norm.includes('pemb')
    ) {
      return candidateAccounts.find((a) => a.key === 'uangMukaPembelian');
    }
    if (
      norm.includes('pelanggan') ||
      norm.includes('penjualan') ||
      norm.includes('konsumen') ||
      norm.includes('customer') ||
      norm.includes('pel')
    ) {
      return candidateAccounts.find((a) => a.key === 'uangMukaPelanggan');
    }
  }

  // ATURAN 2: Beban Dibayar di Muka
  if (norm.includes('dibayar di muka') || norm.includes('dibayar dimuka') || norm.includes('prepaid')) {
    return candidateAccounts.find((a) => a.key === 'bebanDibayarDiMuka');
  }

  // ATURAN 3: Akumulasi Penyusutan
  if (norm.includes('akumulasi penyusutan') || norm.includes('akumulasi depresiasi')) {
    return candidateAccounts.find((a) => a.key === 'akumulasiPenyusutan');
  }

  // ATURAN 4: Laba Ditahan
  if (norm.includes('laba ditahan') || norm.includes('saldo laba')) {
    if (norm.includes('sebelum') || norm.includes('lalu')) {
      return candidateAccounts.find((a) => a.key === 'labaDitahanTahunSebelumnya');
    }
    if (norm.includes('ini') || norm.includes('berjalan')) {
      return candidateAccounts.find((a) => a.key === 'labaDitahanTahunIni');
    }
  }

  // 1. Cek Exact Match pada uraian atau alias
  const exact = candidateAccounts.find(
    (acc) => normalize(acc.uraian) === norm || acc.aliases.some((a) => normalize(a) === norm)
  );
  if (exact) return exact;

  // 2. Cek Substring Match paling spesifik
  let bestMatch: typeof STANDARD_8A6_ACCOUNTS[0] | undefined;
  let maxScore = 0;

  for (const acc of candidateAccounts) {
    for (const a of acc.aliases) {
      const normA = normalize(a);
      if (normA.length < 4) continue;

      if (acc.category.startsWith('hutang') && norm.includes('piutang') && !norm.includes('hutang') && !norm.includes('utang')) {
        continue;
      }
      if (acc.category.startsWith('aktiva') && (norm.includes('hutang') || norm.includes('utang')) && !norm.includes('piutang')) {
        continue;
      }

      if (norm.includes(normA) || (norm.length >= 8 && normA.includes(norm))) {
        if (normA.length > maxScore) {
          maxScore = normA.length;
          bestMatch = acc;
        }
      }
    }
  }

  return bestMatch;
}

export function matchLabaRugiAccount(token: string): typeof LABA_RUGI_MAPPING[0] | undefined {
  if (!token) return undefined;

  // 1. Hapus rumus nomor di dalam kurung seperti "(2 + 3 + 4)", "(8 + 9 - 10)", "(1 - 11)", "(22 - 23)"
  const withoutFormula = token.replace(/\([\d\s+\-.,]+\)/g, '').trim();

  // 2. Normalisasi dan buang nomor urut di depan
  const norm = normalize(withoutFormula).replace(/^\d{1,2}[\s.-]+/, '').trim();
  if (norm.length < 3) return undefined;

  // 3. Abaikan akun-akun subtotal antara atau akun yang tidak dipakai di tabel ringkas
  if (
    (norm.startsWith('jumlah') && !norm.includes('biaya produksi')) ||
    norm.startsWith('total') ||
    norm.includes('bagian laba') ||
    norm.includes('aktivitas normal') ||
    norm.includes('pos luar biasa') ||
    norm.includes('hak minoritas') ||
    norm.includes('barang dalam proses') ||
    norm.includes('upah buruh') ||
    norm.includes('biaya pabrikasi')
  ) {
    return undefined;
  }

  // 4. ATURAN EKSPLISIT (Mencegah tabrakan kata "penjualan" dan "pokok")
  if (norm.includes('harga pokok penjualan') || norm.includes('beban pokok penjualan') || norm === 'hpp') {
    return LABA_RUGI_MAPPING.find((lr) => lr.key === 'hpp');
  }
  if (norm.includes('beban penjualan') || norm.includes('biaya penjualan') || norm.includes('beban pemasaran')) {
    return LABA_RUGI_MAPPING.find((lr) => lr.key === 'bebanPenjualan');
  }
  if (norm === 'penjualan bersih' || norm === 'penjualan' || norm.includes('penjualan bersih')) {
    return LABA_RUGI_MAPPING.find((lr) => lr.key === 'penjualanBersih');
  }

  // 5. Aturan khusus Manufaktur (8A-1) vs Dagang (8A-2) untuk komponen HPP
  if (
    norm.includes('pembelian') ||
    norm.includes('harga pokok produksi') ||
    norm.includes('jumlah biaya produksi') ||
    norm.includes('bahan baku yang digunakan')
  ) {
    return LABA_RUGI_MAPPING.find((lr) => lr.key === 'pembelian');
  }

  if (norm.includes('barang dagangan') || norm.includes('barang jadi') || norm.includes('persediaan')) {
    if (norm.includes('awal')) {
      return LABA_RUGI_MAPPING.find((lr) => lr.key === 'persediaanAwal');
    }
    if (norm.includes('akhir')) {
      return LABA_RUGI_MAPPING.find((lr) => lr.key === 'persediaanAkhir');
    }
  }

  // 6. Cek Exact Match
  const exact = LABA_RUGI_MAPPING.find(
    (lr) => normalize(lr.uraian) === norm || lr.aliases.some((a) => normalize(a) === norm)
  );
  if (exact) return exact;

  // 7. Cek Substring Match dengan panjang alias terpanjang
  let bestMatch: typeof LABA_RUGI_MAPPING[0] | undefined;
  let maxScore = 0;

  for (const lr of LABA_RUGI_MAPPING) {
    for (const a of lr.aliases) {
      const normA = normalize(a);
      if (norm.includes(normA)) {
        if (normA.length > maxScore) {
          maxScore = normA.length;
          bestMatch = lr;
        }
      }
    }
  }

  return bestMatch;
}

/**
 * PARSER CERDAS DUA KOLOM UNTUK FORMULIR TRANSKRIP 8A
 */
export function parseSingleYearTranscript(
  rawText: string,
  targetYear: number
): {
  success: boolean;
  data: NeracaYearData;
  matchedCount: number;
  matchedAktiva: number;
  matchedKewajiban: number;
  matchedEkuitas: number;
  matchedLabaRugi: number;
  message: string;
} {
  const result: NeracaYearData = createEmptyNeracaYear(targetYear);

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  let matchedAktiva = 0;
  let matchedKewajiban = 0;
  let matchedEkuitas = 0;
  let matchedLabaRugi = 0;

  let isLabaRugiSection = false;

  lines.forEach((line) => {
    const upper = line.toUpperCase();
    if (upper.includes('TRANSKRIP KUTIPAN')) return;
    if (upper.includes('ELEMEN DARI NERACA')) {
      isLabaRugiSection = false;
      return;
    }
    if (upper.includes('ELEMEN DARI LAPORAN LABA') || upper.includes('LAPORAN LABA/RUGI')) {
      isLabaRugiSection = true;
      return;
    }

    let rawTokens: string[];
    if (line.includes('\t')) {
      rawTokens = line.split('\t').map((c) => c.trim().replace(/^["']|["']$/g, ''));
    } else if (line.includes(';')) {
      rawTokens = line.split(';').map((c) => c.trim().replace(/^["']|["']$/g, ''));
    } else {
      rawTokens = line.split(/\s{2,}/).map((c) => c.trim().replace(/^["']|["']$/g, ''));
    }

    const tokens = rawTokens.filter((t) => t.length > 0);
    if (tokens.length < 2) return;

    const accountTokenPositions: number[] = [];
    tokens.forEach((tok, idx) => {
      const isPureIndexNumber = /^\d{1,2}\.?$/.test(tok);
      if (!isPureIndexNumber && !isNumericCell(tok) && /[A-Za-z]{3,}/.test(tok)) {
        const normTok = normalize(tok);
        if (
          normTok !== 'uraian' &&
          normTok !== 'nilai rupiah' &&
          normTok !== 'no' &&
          !normTok.startsWith('jumlah')
        ) {
          accountTokenPositions.push(idx);
        }
      }
    });

    accountTokenPositions.forEach((accIdx, segmentOrder) => {
      const accountNameToken = tokens[accIdx];
      const nextAccIdx =
        segmentOrder + 1 < accountTokenPositions.length
          ? accountTokenPositions[segmentOrder + 1]
          : tokens.length;

      let foundValue: number | null = null;
      for (let j = accIdx + 1; j < nextAccIdx; j++) {
        const candidate = tokens[j];
        if (isNumericCell(candidate)) {
          foundValue = parseCleanNumber(candidate);
          break;
        }
      }

      if (foundValue === null) return;

      if (isLabaRugiSection) {
        const matchedLR = matchLabaRugiAccount(accountNameToken);
        if (matchedLR) {
          (result as unknown as Record<string, number>)[matchedLR.key] = foundValue;
          matchedLabaRugi++;
        }
        return;
      }

      const sideHint =
        accountTokenPositions.length >= 2
          ? segmentOrder === 0
            ? 'left_aktiva'
            : 'right_pasiva'
          : undefined;

      const matchedAccount = matchStandardAccount(accountNameToken, sideHint);
      if (matchedAccount) {
        (result as unknown as Record<string, number>)[matchedAccount.key] = foundValue;

        if (
          matchedAccount.category === 'aktiva_lancar' ||
          matchedAccount.category === 'aktiva_tidak_lancar'
        ) {
          matchedAktiva++;
        } else if (
          matchedAccount.category === 'hutang_lancar' ||
          matchedAccount.category === 'kewajiban_tidak_lancar'
        ) {
          matchedKewajiban++;
        } else if (matchedAccount.category === 'ekuitas') {
          matchedEkuitas++;
        }
      } else {
        const matchedLR = matchLabaRugiAccount(accountNameToken);
        if (matchedLR) {
          (result as unknown as Record<string, number>)[matchedLR.key] = foundValue;
          matchedLabaRugi++;
        }
      }
    });
  });

  const totalMatched = matchedAktiva + matchedKewajiban + matchedEkuitas + matchedLabaRugi;

  return {
    success: totalMatched >= 4,
    data: result,
    matchedCount: totalMatched,
    matchedAktiva,
    matchedKewajiban,
    matchedEkuitas,
    matchedLabaRugi,
    message:
      totalMatched >= 4
        ? `Berhasil membaca ${totalMatched} akun: ${matchedAktiva} Aktiva, ${matchedKewajiban} Kewajiban/Hutang, ${matchedEkuitas} Ekuitas, ${matchedLabaRugi} Laba Rugi untuk Tahun ${targetYear}.`
        : 'Tidak cukup akun yang terbaca. Pastikan tabel Excel memuat nama akun dan angka nilai.',
  };
}

/**
 * PARSER MULTI-TAHUN KOMPARATIF (Header memuat kolom tahun 2017, 2018, dll)
 */
export function parseExcelText(
  rawText: string,
  fallbackYear = 2021
): {
  success: boolean;
  data: NeracaYearData[];
  detectedYears: number[];
  unmappedRows: string[];
  message: string;
} {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 3) {
    return {
      success: false,
      data: [],
      detectedYears: [],
      unmappedRows: [],
      message: 'Teks terlalu pendek. Silakan salin tabel neraca dari Excel.',
    };
  }

  let delimiter = '\t';
  if (lines.some((l) => l.includes('\t'))) delimiter = '\t';
  else if (lines.some((l) => l.includes(';'))) delimiter = ';';
  else if (lines.some((l) => l.includes(','))) delimiter = ',';

  let headerRowIndex = -1;
  let yearCols: { colIndex: number; year: number }[] = [];

  for (let r = 0; r < Math.min(5, lines.length); r++) {
    const cols = lines[r].split(delimiter).map((c) => c.trim().replace(/['"]/g, ''));
    const detected: { colIndex: number; year: number }[] = [];

    cols.forEach((col, idx) => {
      const match = col.match(/\b(19\d\d|20\d\d)\b/);
      if (match) {
        const y = parseInt(match[1], 10);
        if (y >= 1990 && y <= 2040) {
          detected.push({ colIndex: idx, year: y });
        }
      }
    });

    if (detected.length >= 2) {
      headerRowIndex = r;
      yearCols = detected;
      break;
    }
  }

  if (yearCols.length === 0) {
    const transcript = parseSingleYearTranscript(rawText, fallbackYear);
    if (transcript.success) {
      return {
        success: true,
        data: [transcript.data],
        detectedYears: [fallbackYear],
        unmappedRows: [],
        message: `Terdeteksi Format Transkrip Dua Kolom. ${transcript.message}`,
      };
    }

    return {
      success: false,
      data: [],
      detectedYears: [],
      unmappedRows: [],
      message: 'Format tidak terdeteksi. Gunakan mode "Transkrip Tahunan 2-Kolom" untuk format Form 8A.',
    };
  }

  yearCols.sort((a, b) => a.year - b.year);
  const detectedYears = yearCols.map((y) => y.year);

  const yearMap: Record<number, NeracaYearData> = {};
  detectedYears.forEach((year) => {
    yearMap[year] = createEmptyNeracaYear(year);
  });

  const unmappedRows: string[] = [];

  for (let r = headerRowIndex + 1; r < lines.length; r++) {
    const rawLine = lines[r];
    const cols = rawLine.split(delimiter).map((c) => c.trim().replace(/['"]/g, ''));
    if (cols.length < 2) continue;

    let matchedKey: keyof NeracaYearData | undefined;

    for (let c = 0; c < Math.min(4, cols.length); c++) {
      const val = cols[c];
      if (val.length < 3) continue;
      const stdAcc = matchStandardAccount(val);
      if (stdAcc) {
        matchedKey = stdAcc.key;
        break;
      }
      const lrAcc = matchLabaRugiAccount(val);
      if (lrAcc) {
        matchedKey = lrAcc.key;
        break;
      }
    }

    if (matchedKey) {
      yearCols.forEach(({ colIndex, year }) => {
        if (colIndex < cols.length) {
          const numVal = parseCleanNumber(cols[colIndex]);
          (yearMap[year] as unknown as Record<string, number>)[matchedKey!] = numVal;
        }
      });
    } else {
      const firstText = cols.find((c) => c.length > 3 && isNaN(Number(c)));
      if (firstText && !normalize(firstText).includes('jumlah') && !normalize(firstText).includes('total')) {
        unmappedRows.push(firstText);
      }
    }
  }

  return {
    success: true,
    data: detectedYears.map((y) => yearMap[y]),
    detectedYears,
    unmappedRows,
    message: `Berhasil mengimpor data Neraca & Laba Rugi ${detectedYears.length} tahun (${detectedYears.join(', ')}).`,
  };
}

/**
 * Format Template Transkrip Tunggal (Form 8A Dua Kolom)
 */
export function generateTranscriptTemplateText(yearData: NeracaYearData = EXACT_USER_IMAGE_DATA[4]): string {
  const lines: string[] = [];
  lines.push('TRANSKRIP KUTIPAN ELEMEN-ELEMEN');
  lines.push('DARI LAPORAN KEUANGAN');
  lines.push('');
  lines.push('I.\tELEMEN DARI NERACA\t\t\t\t');
  lines.push('NO.\tURAIAN\tNILAI RUPIAH\tNO.\tURAIAN\tNILAI (RUPIAH)');

  const aktivaRows = STANDARD_8A6_ACCOUNTS.filter(
    (a) => a.category === 'aktiva_lancar' || a.category === 'aktiva_tidak_lancar'
  );
  const pasivaRows = STANDARD_8A6_ACCOUNTS.filter(
    (a) =>
      a.category === 'hutang_lancar' ||
      a.category === 'kewajiban_tidak_lancar' ||
      a.category === 'ekuitas'
  );

  for (let i = 0; i < 20; i++) {
    const leftAcc = aktivaRows[i];
    const rightAcc = pasivaRows[i];

    const leftNo = leftAcc ? leftAcc.noAkun : '';
    const leftUraian = leftAcc ? leftAcc.uraian : '';
    const leftVal = leftAcc ? (yearData as unknown as Record<string, number>)[leftAcc.key] ?? 0 : '';

    const rightNo = rightAcc ? rightAcc.noAkun : '';
    const rightUraian = rightAcc ? rightAcc.uraian : '';
    const rightVal = rightAcc ? (yearData as unknown as Record<string, number>)[rightAcc.key] ?? 0 : '';

    lines.push(`${leftNo}\t${leftUraian}\t${leftVal}\t${rightNo}\t${rightUraian}\t${rightVal}`);
  }

  lines.push('');
  lines.push('II.\tELEMEN DARI LAPORAN LABA/RUGI\t');
  lines.push('NO.\tURAIAN\tNILAI (RUPIAH)');
  LABA_RUGI_MAPPING.forEach((lr) => {
    const val = (yearData as unknown as Record<string, number>)[lr.key] ?? 0;
    lines.push(`${lr.no}\t${lr.uraian}\t${val}`);
  });

  return lines.join('\n');
}

export function generateStandardExcelTemplate(data: NeracaYearData[] = EXACT_USER_IMAGE_DATA): string {
  const sorted = [...data].sort((a, b) => a.year - b.year);
  const years = sorted.map((d) => d.year);
  const lines: string[] = [];

  lines.push(['NERACA & LABA RUGI 8A', ...years.map(() => '')].join('\t'));
  lines.push(['KODE', 'NO AKUN', 'URAIAN', ...years, 'TREN'].join('\t'));
  lines.push(['AKTIVA', '', '', ...years.map(() => 'FALSE'), ''].join('\t'));

  STANDARD_8A6_ACCOUNTS.forEach((acc) => {
    const vals = sorted.map((d) => (d as unknown as Record<string, number>)[acc.key] ?? 0);
    lines.push([acc.kode, String(acc.noAkun), acc.uraian, ...vals, ''].join('\t'));
  });

  lines.push(['LABA RUGI', '', '', ...years.map(() => ''), ''].join('\t'));
  LABA_RUGI_MAPPING.forEach((lr) => {
    const vals = sorted.map((d) => (d as unknown as Record<string, number>)[lr.key] ?? 0);
    lines.push(['8A-LR', String(lr.no), lr.uraian, ...vals, ''].join('\t'));
  });

  return lines.join('\n');
}

export function generateCSVContent(data: NeracaYearData[]): string {
  const sorted = [...data].sort((a, b) => a.year - b.year);
  const years = sorted.map((d) => d.year);
  const lines: string[] = [];

  lines.push(['"KODE"', '"NO AKUN"', '"URAIAN"', ...years.map((y) => `"${y}"`)].join(','));
  STANDARD_8A6_ACCOUNTS.forEach((acc) => {
    const vals = sorted.map((d) => (d as unknown as Record<string, number>)[acc.key] ?? 0);
    lines.push([`"${acc.kode}"`, `"${acc.noAkun}"`, `"${acc.uraian}"`, ...vals].join(','));
  });
  LABA_RUGI_MAPPING.forEach((lr) => {
    const vals = sorted.map((d) => (d as unknown as Record<string, number>)[lr.key] ?? 0);
    lines.push([`"8A-LR"`, `"${lr.no}"`, `"${lr.uraian}"`, ...vals].join(','));
  });

  return lines.join('\n');
}

/**
 * Menghitung subtotal resmi Neraca 8A-6, keseimbangan, dan derivasi penyusutan/laba bersih per tahun.
 */
export function computeNeracaYears(years: NeracaYearData[]): ComputedNeracaYear[] {
  const sorted = [...years].sort((a, b) => a.year - b.year);

  return sorted.map((d, idx) => {
    const totalAktivaLancar =
      d.kasDanSetaraKas +
      d.investasiSementara +
      d.piutangUsahaPihakKetiga +
      d.piutangUsahaPihakIstimewa +
      d.piutangLainPihakKetiga +
      d.piutangLainPihakIstimewa -
      Math.abs(d.penyisihanPiutangRaguRagu) +
      d.persediaan +
      d.bebanDibayarDiMuka +
      d.uangMukaPembelian +
      d.aktivaLancarLainnya;

    const totalAktivaTetapBersih =
      d.tanahDanBangunan + d.aktivaTetapLainnya - Math.abs(d.akumulasiPenyusutan);

    const totalAktivaTidakLancar =
      d.piutangJangkaPanjang +
      totalAktivaTetapBersih +
      d.investasiPerusahaanAsosiasi +
      d.investasiJangkaPanjangLainnya +
      d.hartaTidakBerwujud +
      d.aktivaPajakTangguhan +
      d.aktivaTidakLancarLainnya;

    const totalAktiva = totalAktivaLancar + totalAktivaTidakLancar;

    const totalHutangLancar =
      d.hutangUsahaPihakKetiga +
      d.hutangUsahaPihakIstimewa +
      d.hutangBunga +
      d.hutangPajak +
      d.hutangDeviden +
      d.biayaYangMasihHarusDibayar +
      d.hutangBank +
      d.bagianHutangJangkaPanjangJatuhTempo +
      d.uangMukaPelanggan +
      d.kewajibanLancarLainnya;

    const totalKewajibanTidakLancar =
      d.hutangBankJangkaPanjang +
      d.hutangUsahaJangkaPanjangPihakKetiga +
      d.hutangUsahaJangkaPanjangPihakIstimewa +
      d.kewajibanPajakTangguhan +
      d.kewajibanTidakLancarLainnya;

    const totalKewajiban = totalHutangLancar + totalKewajibanTidakLancar;

    const totalEkuitas =
      d.modalSaham +
      d.agioSaham +
      d.labaDitahanTahunSebelumnya +
      d.labaDitahanTahunIni +
      d.ekuitasLainLain;

    const totalKewajibanDanEkuitas = totalKewajiban + totalEkuitas;
    const selisihNeraca = totalAktiva - totalKewajibanDanEkuitas;
    const neracaSeimbang = Math.abs(selisihNeraca) <= Math.max(1000, totalAktiva * 0.0005);
    const modalKerjaBersih = totalAktivaLancar - totalHutangLancar;

    const prev = idx > 0 ? sorted[idx - 1] : undefined;
    const deltaAkum =
      prev && prev.akumulasiPenyusutan > 0
        ? Math.max(0, Math.abs(d.akumulasiPenyusutan) - Math.abs(prev.akumulasiPenyusutan))
        : Math.round(Math.max(0, totalAktivaTetapBersih) * 0.08);

    const prevGrossFixed = prev ? prev.tanahDanBangunan + prev.aktivaTetapLainnya : 0;
    const currGrossFixed = d.tanahDanBangunan + d.aktivaTetapLainnya;
    const capexDerived = prev && prevGrossFixed > 0 ? Math.max(0, currGrossFixed - prevGrossFixed) : 0;

    const labaBersihDerived = d.labaBersih ?? d.labaDitahanTahunIni ?? 0;

    return {
      ...d,
      totalAktivaLancar,
      totalAktivaTetapBersih,
      totalAktivaTidakLancar,
      totalAktiva,
      totalHutangLancar,
      totalKewajibanTidakLancar,
      totalKewajiban,
      totalEkuitas,
      totalKewajibanDanEkuitas,
      neracaSeimbang,
      selisihNeraca,
      modalKerjaBersih,
      labaBersihDerived,
      penyusutanDerived: deltaAkum,
      capexDerived,
    };
  });
}

/**
 * Adapter deterministik dari data 40-akun Neraca 8A-6 + Transkrip Laba Rugi
 * ke HistoricalYearRecord yang dipakai oleh Tahap 2–6 (Makro, Pro-Forma, Valuasi, PPh, Laporan).
 * Tahun yang seluruh akunnya nol (mis. kolom kosong) disaring agar proyeksi tidak terdistorsi.
 */
export function convertNeracaYearsToHistoricalRecords(
  neracaYears: NeracaYearData[],
  scaleMultiplier = 1
): HistoricalYearRecord[] {
  const computed = computeNeracaYears(neracaYears);

  const nonEmpty = computed.filter(
    (c) =>
      Math.abs(c.totalAktiva) > 0 ||
      Math.abs(c.totalKewajibanDanEkuitas) > 0 ||
      Math.abs(c.penjualanBersih ?? 0) > 0
  );

  return nonEmpty.map((c) => {
    const s = scaleMultiplier;
    const piutangUsahaNeto =
      (c.piutangUsahaPihakKetiga +
        c.piutangUsahaPihakIstimewa -
        Math.abs(c.penyisihanPiutangRaguRagu)) *
      s;

    const asetLancarLainnya =
      (c.investasiSementara +
        c.piutangLainPihakKetiga +
        c.piutangLainPihakIstimewa +
        c.bebanDibayarDiMuka +
        c.uangMukaPembelian +
        c.aktivaLancarLainnya) *
      s;

    const asetTidakLancarLainnya =
      (c.piutangJangkaPanjang +
        c.investasiPerusahaanAsosiasi +
        c.investasiJangkaPanjangLainnya +
        c.hartaTidakBerwujud +
        c.aktivaPajakTangguhan +
        c.aktivaTidakLancarLainnya) *
      s;

    const utangUsaha = (c.hutangUsahaPihakKetiga + c.hutangUsahaPihakIstimewa) * s;
    const utangBankPendek = (c.hutangBank + c.bagianHutangJangkaPanjangJatuhTempo) * s;
    const liabPendekLain =
      (c.hutangBunga +
        c.hutangPajak +
        c.hutangDeviden +
        c.biayaYangMasihHarusDibayar +
        c.uangMukaPelanggan +
        c.kewajibanLancarLainnya) *
      s;

    const liabPanjangLain =
      (c.hutangUsahaJangkaPanjangPihakKetiga +
        c.hutangUsahaJangkaPanjangPihakIstimewa +
        c.kewajibanPajakTangguhan +
        c.kewajibanTidakLancarLainnya) *
      s;

    const pendapatan = (c.penjualanBersih ?? 0) * s;
    const hpp =
      c.hpp !== undefined
        ? c.hpp * s
        : c.labaKotor !== undefined
          ? Math.max(0, pendapatan - c.labaKotor * s)
          : 0;

    const penyusutan = (c.penyusutanDerived ?? 0) * s;
    const totalBebanOperasional =
      ((c.bebanPenjualan ?? 0) + (c.bebanUmumDanAdministrasi ?? 0)) * s;

    // Jika labaUsaha eksplisit tersedia, pastikan (pendapatan - hpp - bebanUsaha - penyusutan) = labaUsaha
    let bebanUsahaTanpaDepr = Math.max(0, totalBebanOperasional - penyusutan);
    if (c.labaUsaha !== undefined && pendapatan > 0) {
      const impliedOpexPlusDepr = pendapatan - hpp - c.labaUsaha * s;
      bebanUsahaTanpaDepr = Math.max(0, impliedOpexPlusDepr - penyusutan);
    }

    const penghasilanBebanLain = (c.penghasilanBebanLain ?? 0) * s;
    const bebanPajak = (c.bebanPajak ?? 0) * s;

    // Jika beban bunga tidak terpisah di 8A, nilainya 0 dan penghasilanBebanLain menampung pos non-operasional neto
    return {
      year: c.year,
      balanceSheet: {
        kasDanSetaraKas: c.kasDanSetaraKas * s,
        piutangUsaha: piutangUsahaNeto,
        persediaan: c.persediaan * s,
        asetLancarLainnya,
        asetTetapNeto: c.totalAktivaTetapBersih * s,
        asetTidakLancarLainnya,
        utangUsaha,
        utangBankJangkaPendek: utangBankPendek,
        liabilitasJangkaPendekLainnya: liabPendekLain,
        utangBankJangkaPanjang: c.hutangBankJangkaPanjang * s,
        liabilitasJangkaPanjangLainnya: liabPanjangLain,
        modalSaham: c.modalSaham * s,
        saldoLaba: (c.labaDitahanTahunSebelumnya + c.labaDitahanTahunIni) * s,
        komponenEkuitasLainnya: (c.agioSaham + c.ekuitasLainLain) * s,
      },
      incomeStatement: {
        pendapatanUsaha: pendapatan,
        bebanPokokPenjualan: hpp,
        bebanUsaha: bebanUsahaTanpaDepr,
        penyusutanDanAmortisasi: penyusutan,
        bebanBunga: 0,
        pendapatanBebanLainNeto: penghasilanBebanLain,
        bebanPajakPenghasilan: bebanPajak,
      },
    };
  });
}
