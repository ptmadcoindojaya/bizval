export interface NeracaAccountRow {
  kode: string;
  noAkun: number;
  uraian: string;
  category: 'aktiva_lancar' | 'aktiva_tidak_lancar' | 'hutang_lancar' | 'kewajiban_tidak_lancar' | 'ekuitas';
  key: keyof NeracaYearData;
  isContra?: boolean;
}

export interface NeracaYearData {
  year: number;

  // I. ELEMEN DARI NERACA
  // AKTIVA LANCAR (1 - 11)
  kasDanSetaraKas: number; // 1
  investasiSementara: number; // 2
  piutangUsahaPihakKetiga: number; // 3
  piutangUsahaPihakIstimewa: number; // 4
  piutangLainPihakKetiga: number; // 5
  piutangLainPihakIstimewa: number; // 6
  penyisihanPiutangRaguRagu: number; // 7 (contra)
  persediaan: number; // 8
  bebanDibayarDiMuka: number; // 9
  uangMukaPembelian: number; // 10
  aktivaLancarLainnya: number; // 11

  // AKTIVA TIDAK LANCAR (12 - 20)
  piutangJangkaPanjang: number; // 12
  tanahDanBangunan: number; // 13
  aktivaTetapLainnya: number; // 14
  akumulasiPenyusutan: number; // 15 (contra)
  investasiPerusahaanAsosiasi: number; // 16
  investasiJangkaPanjangLainnya: number; // 17
  hartaTidakBerwujud: number; // 18
  aktivaPajakTangguhan: number; // 19
  aktivaTidakLancarLainnya: number; // 20

  // PASIVA - HUTANG LANCAR (1 - 10)
  hutangUsahaPihakKetiga: number; // 1
  hutangUsahaPihakIstimewa: number; // 2
  hutangBunga: number; // 3
  hutangPajak: number; // 4
  hutangDeviden: number; // 5
  biayaYangMasihHarusDibayar: number; // 6
  hutangBank: number; // 7
  bagianHutangJangkaPanjangJatuhTempo: number; // 8
  uangMukaPelanggan: number; // 9
  kewajibanLancarLainnya: number; // 10

  // PASIVA - KEWAJIBAN TIDAK LANCAR (11 - 15)
  hutangBankJangkaPanjang: number; // 11
  hutangUsahaJangkaPanjangPihakKetiga: number; // 12
  hutangUsahaJangkaPanjangPihakIstimewa: number; // 13
  kewajibanPajakTangguhan: number; // 14
  kewajibanTidakLancarLainnya: number; // 15

  // EKUITAS (16 - 20)
  modalSaham: number; // 16
  agioSaham: number; // 17
  labaDitahanTahunSebelumnya: number; // 18
  labaDitahanTahunIni: number; // 19
  ekuitasLainLain: number; // 20

  // II. ELEMEN DARI LAPORAN LABA/RUGI (Transkrip 8A)
  penjualanBersih?: number; // 1
  persediaanAwal?: number; // 2
  pembelian?: number; // 3
  persediaanAkhir?: number; // 4
  hpp?: number; // 5
  labaKotor?: number; // 6
  bebanPenjualan?: number; // 7
  bebanUmumDanAdministrasi?: number; // 8
  labaUsaha?: number; // 9
  penghasilanBebanLain?: number; // 10
  labaSebelumPajak?: number; // 12
  bebanPajak?: number; // 13
  labaBersih?: number; // 18
}

export interface ComputedNeracaYear extends NeracaYearData {
  totalAktivaLancar: number;
  totalAktivaTetapBersih: number;
  totalAktivaTidakLancar: number;
  totalAktiva: number; // JUMLAH AKTIVA

  totalHutangLancar: number;
  totalKewajibanTidakLancar: number;
  totalKewajiban: number; // JUMLAH KEWAJIBAN
  totalEkuitas: number; // JUMLAH EKUITAS
  totalKewajibanDanEkuitas: number; // JUMLAH KEWAJIBAN DAN EKUITAS

  neracaSeimbang: boolean;
  selisihNeraca: number;
  modalKerjaBersih: number;

  // Derived properties
  labaBersihDerived?: number;
  penyusutanDerived?: number;
  capexDerived?: number;
  utangBersihBaruDerived?: number;
  fcfeDerived?: number;
}

export interface AssetGrowthItem {
  year: number;
  totalAktiva: number;
  aktivaLancar: number;
  aktivaTidakLancar: number;
  kasDanSetaraKas: number;
  pertumbuhanNominal: number;
  pertumbuhanPersen: number;
  proporsiAktivaLancar: number;
  proporsiAktivaTidakLancar: number;
}

export interface RatioItem {
  value: number;
  formatted: string;
  unit: string;
  benchmark: string;
  status: 'safe' | 'warning' | 'alert' | 'neutral';
  keterangan: string;
}

export interface YearRatios {
  year: number;
  currentRatio: RatioItem;
  quickRatio: RatioItem;
  cashRatio: RatioItem;
  netWorkingCapital: number;
  dar: RatioItem;
  der: RatioItem;
  ltder: RatioItem;
  equityMultiplier: RatioItem;
  overallHealthScore: number;
  healthGrade: 'Sangat Sehat' | 'Sehat' | 'Cukup' | 'Waspada' | 'Kritis';
}

export type ComputedYearFinancials = ComputedNeracaYear;
